import * as THREE from 'three';
import { createCoverTextures, createSpineTextures, createPageEdgeTexture } from './leatherTextures';
import { createInsideFrontCover, createInsideBackCover, buildPortfolioSheets } from './pageRenderer';

export const BOOK_DIMS = {
  coverW: 2.74,
  coverH: 3.74,
  coverT: 0.085,
  pageW: 2.54,
  pageH: 3.54,
  thickness: 0.52,
};

const SEG_X = 32;
const SEG_Y = 16;

function createCurvedSheetGeometry(width, height, isBack = false) {
  const geo = new THREE.PlaneGeometry(width, height, SEG_X, SEG_Y);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  // Store normalized u (0..1 from spine to fore-edge) and y (-h/2..+h/2)
  const baseU = new Float32Array(pos.count);
  const baseY = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i); // -width/2 .. +width/2
    const rawY = pos.getY(i);
    const u = (rawX + width / 2) / width; // 0 at spine, 1 at outer edge
    baseU[i] = u;
    baseY[i] = rawY;
    pos.setX(i, u * width);

    if (isBack) {
      // Mirror U so when rotated 180 deg onto the left stack, text reads left-to-right cleanly
      uv.setX(i, 1 - uv.getX(i));
    }
  }

  geo.userData.baseU = baseU;
  geo.userData.baseY = baseY;
  geo.userData.isBack = isBack;
  // Generous bounding sphere covering both right (+W) and flipped-left (-W) positions so raycasting NEVER misses a flipped page!
  geo.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, 0, 0),
    Math.hypot(width, height * 0.5) + 0.6
  );
  return geo;
}

function deformSheetGeometry(geo, progress, zBaseRight, zBaseLeft, hoverCurl = 0) {
  const pos = geo.attributes.position;
  const baseU = geo.userData.baseU;
  const baseY = geo.userData.baseY;
  const isBack = geo.userData.isBack;
  const W = BOOK_DIMS.pageW;
  const H = BOOK_DIMS.pageH;

  // Progress: 0 = resting on right stack, 1 = resting on left stack
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const sinP = Math.sin(p * Math.PI);
  const spineZ = THREE.MathUtils.lerp(zBaseRight, zBaseLeft, p);
  const faceOffset = isBack ? -0.0022 : 0.0022;

  for (let i = 0; i < pos.count; i++) {
    const u = baseU[i];
    const y = baseY[i];
    const vNorm = (y + H / 2) / H; // 0 bottom .. 1 top

    // Natural flexible trailing bend during page turn
    const turnLag = sinP * 0.48 * Math.pow(u, 1.38);
    // Subtle corner-curl when hovering outer edge
    const cornerFactor = Math.pow(u, 2.2) * (1 - vNorm * 0.45);
    const curlAngle = hoverCurl * 0.32 * cornerFactor;

    const theta = THREE.MathUtils.clamp(p * Math.PI - turnLag + curlAngle, 0, Math.PI);

    // Natural gentle arch of an open book page (always arching toward +Z / viewer) + mid-flip lift
    const restingArch = Math.sin(u * Math.PI) * 0.055 * (1 - sinP * 0.45);
    const midLift = sinP * 0.14 * Math.sin(u * Math.PI * 0.85);

    const r = u * W;
    const nx = Math.sin(theta);
    const nz = Math.cos(theta);

    const x = Math.cos(theta) * r + nx * faceOffset;
    const z = spineZ + Math.sin(theta) * r + restingArch + midLift + nz * faceOffset;

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export class Book3D {
  constructor(portfolioData) {
    this.data = portfolioData;
    this.root = new THREE.Group();
    this.bookCenterGroup = new THREE.Group();
    this.root.add(this.bookCenterGroup);

    // State
    // spread = 0 => Closed book (spinning in space)
    // spread = 1 => Open to Inside Front Cover (L) + Page 1 Table of Contents (R)
    // spread = 2 => Page 2 About (L) + Page 3 Skills (R)
    // spread = 3 => Page 4 Work 1 (L) + Page 5 Work 2 (R)
    // spread = 4 => Page 6 Case Study (L) + Page 7 Lab (R)
    // spread = 5 => Page 8 Experience (L) + Page 9 Contact (R)
    // spread = 6 => Page 10 Colophon (L) + Inside Back Cover (R)
    this.targetSpread = 0;
    this.openProgress = 0; // 0 = closed, 1 = fully open
    this.sheetProgress = [];
    this.sheetTarget = [];
    this.hoverCurl = [];

    // Drag-to-flip state
    this.dragState = null; // { sheetIndex, startProgress, currentProgress }

    // Interactive mesh tracking
    this.hitMeshes = [];
    this.sheets = [];
    this.clasps = [];

    this._buildBook();
  }

  get totalSpreads() {
    return this.sheets.length + 1; // 6 open spreads (1..6), 0 is closed
  }

  _buildBook() {
    const { coverW, coverH, coverT, pageW, pageH, thickness } = BOOK_DIMS;
    const halfT = thickness / 2;

    // 1. Procedural leather textures matching the uploaded antique leather book
    const frontTex = createCoverTextures({
      title: this.data.coverTitle,
      subtitle: this.data.coverSubtitle,
      isFront: true,
    });
    const backTex = createCoverTextures({ isFront: false });
    const spineTex = createSpineTextures();
    const pageEdgeTex = createPageEdgeTexture();

    const insideFront = createInsideFrontCover(this.data);
    const insideBack = createInsideBackCover(this.data);
    this.insideFront = insideFront;
    this.insideBack = insideBack;

    const leatherEdgeMat = new THREE.MeshStandardMaterial({
      color: '#522215',
      roughness: 0.78,
      metalness: 0.06,
    });

    const frontOuterMat = new THREE.MeshStandardMaterial({
      map: frontTex.map,
      bumpMap: frontTex.bumpMap,
      bumpScale: 0.032,
      roughnessMap: frontTex.roughnessMap,
      roughness: 0.85,
      metalness: 0.24,
    });

    const frontInnerMat = new THREE.MeshStandardMaterial({
      map: insideFront.texture,
      roughness: 0.82,
      metalness: 0.02,
    });

    const backOuterMat = new THREE.MeshStandardMaterial({
      map: backTex.map,
      bumpMap: backTex.bumpMap,
      bumpScale: 0.025,
      roughnessMap: backTex.roughnessMap,
      roughness: 0.85,
      metalness: 0.14,
    });

    const backInnerMat = new THREE.MeshStandardMaterial({
      map: insideBack.texture,
      roughness: 0.82,
      metalness: 0.02,
    });

    // 2. Front Cover Pivot (hinged at spine x=0, z=+halfT)
    this.frontCoverPivot = new THREE.Group();
    this.frontCoverPivot.position.set(0, 0, halfT);
    this.bookCenterGroup.add(this.frontCoverPivot);

    const coverGeo = new THREE.BoxGeometry(coverW, coverH, coverT);
    const frontCoverMesh = new THREE.Mesh(coverGeo, [
      leatherEdgeMat, // +x fore-edge
      leatherEdgeMat, // -x spine edge
      leatherEdgeMat, // +y top
      leatherEdgeMat, // -y bottom
      frontOuterMat,  // +z front cover
      frontInnerMat,  // -z inside front cover
    ]);
    frontCoverMesh.position.set(coverW / 2, 0, coverT / 2);
    frontCoverMesh.castShadow = true;
    frontCoverMesh.receiveShadow = true;
    frontCoverMesh.userData = { role: 'frontCover' };
    this.frontCoverPivot.add(frontCoverMesh);
    this.frontCoverMesh = frontCoverMesh;

    // 3. Two Ornate Brass Clasps (matching the 2 brass clasps in the reference photo)
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#dfc06e',
      roughness: 0.32,
      metalness: 0.88,
    });
    const darkBrassMat = new THREE.MeshStandardMaterial({
      color: '#9c7d34',
      roughness: 0.42,
      metalness: 0.82,
    });

    [-1.02, 1.02].forEach((claspY) => {
      const claspGroup = new THREE.Group();
      claspGroup.position.set(coverW - 0.16, claspY, coverT + 0.008);

      // Decorative tapered brass base plate riveted to the front cover
      const plateShape = new THREE.Shape();
      plateShape.moveTo(-0.24, -0.09);
      plateShape.lineTo(0.16, -0.045);
      plateShape.lineTo(0.16, 0.045);
      plateShape.lineTo(-0.24, 0.09);
      plateShape.closePath();

      const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
      const plateMesh = new THREE.Mesh(plateGeo, brassMat);
      claspGroup.add(plateMesh);

      // Small brass rivets
      [-0.17, -0.06].forEach((rx) => {
        const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), darkBrassMat);
        rivet.position.set(rx, 0, 0.026);
        claspGroup.add(rivet);
      });

      // Hinged latch strap that wraps over the fore-edge when closed
      const latchPivot = new THREE.Group();
      latchPivot.position.set(0.16, 0, 0.01);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.085, thickness + coverT * 1.4), brassMat);
      strap.position.set(0.015, 0, -(thickness + coverT * 1.4) / 2);
      latchPivot.add(strap);

      // Catch tip
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.03), darkBrassMat);
      tip.position.set(-0.02, 0, -(thickness + coverT * 1.4));
      latchPivot.add(tip);

      claspGroup.add(latchPivot);
      this.frontCoverPivot.add(claspGroup);
      this.clasps.push(latchPivot);
    });

    // 4. Back Cover Pivot (hinged at spine x=0, z=-halfT)
    this.backCoverPivot = new THREE.Group();
    this.backCoverPivot.position.set(0, 0, -halfT);
    this.bookCenterGroup.add(this.backCoverPivot);

    const backCoverMesh = new THREE.Mesh(coverGeo, [
      leatherEdgeMat,
      leatherEdgeMat,
      leatherEdgeMat,
      leatherEdgeMat,
      backInnerMat,   // +z inside back cover
      backOuterMat,   // -z outside back cover
    ]);
    backCoverMesh.position.set(coverW / 2, 0, -coverT / 2);
    backCoverMesh.castShadow = true;
    backCoverMesh.receiveShadow = true;
    backCoverMesh.userData = { role: 'backCover' };
    this.backCoverPivot.add(backCoverMesh);
    this.backCoverMesh = backCoverMesh;

    // 4b. Glowing Video-Game Gold Medallion Easter Egg on the Back Cover
    this._buildBackMedallion(coverW, coverT);

    // 5. Rounded Spine with 5 Sculpted Raised Leather Bands (matching the photo!)
    this.spineGroup = new THREE.Group();
    this.bookCenterGroup.add(this.spineGroup);

    const spineRadius = halfT + coverT * 0.92;
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTex.map,
      roughness: 0.76,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });

    const spineShellGeo = new THREE.CylinderGeometry(
      spineRadius,
      spineRadius,
      coverH + 0.02,
      24,
      1,
      true,
      Math.PI,
      Math.PI
    );
    const spineShell = new THREE.Mesh(spineShellGeo, spineMat);
    spineShell.castShadow = true;
    spineShell.receiveShadow = true;
    this.spineGroup.add(spineShell);

    // Spine top & bottom leather endcaps
    const endCapGeo = new THREE.CircleGeometry(spineRadius, 20, Math.PI / 2, Math.PI);
    const topCap = new THREE.Mesh(endCapGeo, leatherEdgeMat);
    topCap.rotation.x = -Math.PI / 2;
    topCap.position.y = (coverH + 0.02) / 2;
    this.spineGroup.add(topCap);

    const botCap = new THREE.Mesh(endCapGeo, leatherEdgeMat);
    botCap.rotation.x = Math.PI / 2;
    botCap.position.y = -(coverH + 0.02) / 2;
    this.spineGroup.add(botCap);

    // 5 Raised Spine Ribs/Bands (identical to the 5 prominent bands on the uploaded book!)
    const bandMat = new THREE.MeshStandardMaterial({
      color: '#6b301f',
      roughness: 0.72,
      metalness: 0.08,
    });
    const bandYPositions = [-1.22, -0.61, 0, 0.61, 1.22];
    bandYPositions.forEach((by) => {
      const ribGeo = new THREE.TorusGeometry(spineRadius * 0.98, 0.068, 12, 24, Math.PI);
      const rib = new THREE.Mesh(ribGeo, bandMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = Math.PI / 2;
      rib.position.y = by;
      rib.scale.set(1, 1.15, 0.95);
      rib.castShadow = true;
      this.spineGroup.add(rib);
    });

    // 6. Thick Aged Parchment Page Block (visible from top, bottom, fore-edge when closed & open)
    const pageEdgeMat = new THREE.MeshStandardMaterial({
      map: pageEdgeTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    const pageTopMat = new THREE.MeshStandardMaterial({
      color: '#e5d4b2',
      roughness: 0.9,
    });

    const rightBlockGeo = new THREE.BoxGeometry(pageW, pageH, thickness * 0.86);
    this.rightPageBlock = new THREE.Mesh(rightBlockGeo, [
      pageEdgeMat, // +x fore-edge
      pageTopMat,  // -x spine
      pageEdgeMat, // +y top
      pageEdgeMat, // -y bottom
      pageTopMat,  // +z
      pageTopMat,  // -z
    ]);
    this.rightPageBlock.position.set(pageW / 2 + 0.02, 0, 0);
    this.rightPageBlock.castShadow = true;
    this.rightPageBlock.receiveShadow = true;
    this.bookCenterGroup.add(this.rightPageBlock);

    // Left page block (appears smoothly as pages accumulate on the left side when open)
    const leftBlockGeo = new THREE.BoxGeometry(pageW, pageH, thickness * 0.86);
    this.leftPageBlock = new THREE.Mesh(leftBlockGeo, [
      pageTopMat,
      pageEdgeMat,
      pageEdgeMat,
      pageEdgeMat,
      pageTopMat,
      pageTopMat,
    ]);
    this.leftPageBlock.position.set(-pageW / 2 - 0.02, 0, -halfT + 0.04);
    this.leftPageBlock.scale.z = 0.001;
    this.leftPageBlock.visible = false;
    this.bookCenterGroup.add(this.leftPageBlock);

    // 7. Build 5 Double-Sided Curved Interactive Portfolio Sheets
    const sheetData = buildPortfolioSheets(this.data);
    this.sheetsGroup = new THREE.Group();
    this.bookCenterGroup.add(this.sheetsGroup);

    sheetData.forEach((sd, idx) => {
      const frontGeo = createCurvedSheetGeometry(pageW, pageH, false);
      const backGeo = createCurvedSheetGeometry(pageW, pageH, true);

      const frontMat = new THREE.MeshStandardMaterial({
        map: sd.front.texture,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE.FrontSide,
      });

      const backMat = new THREE.MeshStandardMaterial({
        map: sd.back.texture,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE.BackSide,
      });

      const frontMesh = new THREE.Mesh(frontGeo, frontMat);
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = true;
      frontMesh.userData = {
        role: 'pageFace',
        sheetIndex: idx,
        side: 'front',
        hotspots: sd.front.hotspots,
      };

      const backMesh = new THREE.Mesh(backGeo, backMat);
      backMesh.castShadow = true;
      backMesh.receiveShadow = true;
      backMesh.userData = {
        role: 'pageFace',
        sheetIndex: idx,
        side: 'back',
        hotspots: sd.back.hotspots,
      };

      this.sheetsGroup.add(frontMesh);
      this.sheetsGroup.add(backMesh);

      this.sheets.push({
        index: idx,
        frontGeo,
        backGeo,
        frontMesh,
        backMesh,
        frontHotspots: sd.front.hotspots,
        backHotspots: sd.back.hotspots,
      });
      this.sheetProgress.push(0);
      this.sheetTarget.push(0);
      this.hoverCurl.push(0);
    });

    // Initial geometry layout
    this._updateBookGeometry(1);
  }

  setSpread(spreadIndex) {
    const clamped = Math.max(0, Math.min(this.totalSpreads, spreadIndex));
    this.targetSpread = clamped;

    // Update target progress for each of the 5 sheets
    // Spread 1 => all 5 sheets on right (0)
    // Spread 2 => sheet 0 on left (1), sheets 1..4 on right (0)
    // ...
    // Spread 6 => all 5 sheets on left (1)
    const flippedCount = Math.max(0, clamped - 1);
    for (let i = 0; i < this.sheets.length; i++) {
      this.sheetTarget[i] = i < flippedCount ? 1 : 0;
    }
  }

  getActiveRightSheetIndex() {
    if (this.targetSpread === 0) return -1;
    const idx = this.targetSpread - 1;
    return idx >= 0 && idx < this.sheets.length ? idx : -1;
  }

  getActiveLeftSheetIndex() {
    if (this.targetSpread <= 1) return -1;
    const idx = this.targetSpread - 2;
    return idx >= 0 && idx < this.sheets.length ? idx : -1;
  }

  startDrag(direction) {
    // direction: 'next' drags active right sheet (0 -> 1), 'prev' drags active left sheet (1 -> 0)
    if (this.targetSpread === 0) return false;
    if (direction === 'next') {
      const idx = this.getActiveRightSheetIndex();
      if (idx === -1) return false;
      this.dragState = { sheetIndex: idx, direction: 'next', progress: this.sheetProgress[idx] };
      return true;
    } else {
      const idx = this.getActiveLeftSheetIndex();
      if (idx === -1) return false;
      this.dragState = { sheetIndex: idx, direction: 'prev', progress: this.sheetProgress[idx] };
      return true;
    }
  }

  updateDrag(deltaProgress) {
    if (!this.dragState) return;
    const idx = this.dragState.sheetIndex;
    const nextP = THREE.MathUtils.clamp(deltaProgress, 0.01, 0.99);
    this.dragState.progress = nextP;
    this.sheetProgress[idx] = nextP;
    this.sheetTarget[idx] = nextP;
  }

  endDrag() {
    if (!this.dragState) return { changed: false, newSpread: this.targetSpread };
    const { sheetIndex, direction, progress } = this.dragState;
    this.dragState = null;

    let newSpread = this.targetSpread;
    if (direction === 'next' && progress > 0.34) {
      newSpread = Math.min(this.totalSpreads, this.targetSpread + 1);
    } else if (direction === 'prev' && progress < 0.66) {
      newSpread = Math.max(1, this.targetSpread - 1);
    }

    const changed = newSpread !== this.targetSpread;
    this.setSpread(newSpread);
    return { changed, newSpread, sheetIndex };
  }

  setHoverEdge(side, amount) {
    // side: 'right' | 'left' | null
    for (let i = 0; i < this.hoverCurl.length; i++) {
      this.hoverCurl[i] = 0;
    }
    if (this.targetSpread === 0 || this.dragState) return;
    if (side === 'right') {
      const idx = this.getActiveRightSheetIndex();
      if (idx !== -1) this.hoverCurl[idx] = amount;
    } else if (side === 'left') {
      const idx = this.getActiveLeftSheetIndex();
      if (idx !== -1) this.hoverCurl[idx] = -amount;
    }
  }

  _buildBackMedallion(coverW, coverT) {
    const group = new THREE.Group();
    // Centered on the outer face (-Z) of the back cover
    group.position.set(coverW / 2, 0, -coverT - 0.01);
    group.rotation.y = Math.PI; // Local +Z now faces outward from the back cover
    this.backCoverPivot.add(group);
    this.backMedallionGroup = group;
    this.medallionHover = 0;
    this.medallionTime = 0;

    // Outer sculpted gold bezel ring
    this.medallionRingMat = new THREE.MeshStandardMaterial({
      color: '#ffd86b',
      emissive: '#ffaa1d',
      emissiveIntensity: 0.75,
      metalness: 0.92,
      roughness: 0.18,
    });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 16, 48), this.medallionRingMat);
    group.add(outerRing);

    // Inner delicate gold ring
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.012, 12, 36), this.medallionRingMat);
    innerRing.position.z = 0.008;
    group.add(innerRing);

    // Glowing faceted gold-amber gem core
    this.medallionGemMat = new THREE.MeshStandardMaterial({
      color: '#ffe89c',
      emissive: '#ffb82e',
      emissiveIntensity: 1.15,
      metalness: 0.75,
      roughness: 0.12,
    });
    const gemCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), this.medallionGemMat);
    gemCore.scale.set(1, 1, 0.38);
    gemCore.position.z = 0.014;
    group.add(gemCore);
    this.medallionGem = gemCore;

    // Video-game style radial golden aura glow sprite
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const gctx = glowCanvas.getContext('2d');
    const grad = gctx.createRadialGradient(128, 128, 6, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 245, 190, 0.95)');
    grad.addColorStop(0.28, 'rgba(255, 198, 66, 0.58)');
    grad.addColorStop(0.62, 'rgba(255, 152, 24, 0.18)');
    grad.addColorStop(1, 'rgba(255, 140, 0, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 256);

    const glowMat = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(glowCanvas),
      color: '#ffd86b',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.medallionGlowSprite = new THREE.Sprite(glowMat);
    this.medallionGlowSprite.position.z = 0.05;
    this.medallionGlowSprite.scale.set(0.95, 0.95, 1);
    group.add(this.medallionGlowSprite);

    // Orbiting tiny golden sparkle motes around the circle
    this.medallionSparkles = [];
    const sparkleMat = new THREE.MeshBasicMaterial({
      color: '#fff4c2',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkleGeo = new THREE.OctahedronGeometry(0.018, 0);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(sparkleGeo, sparkleMat.clone());
      sp.userData.angleOffset = (i / 6) * Math.PI * 2;
      sp.userData.radius = 0.27 + (i % 2) * 0.06;
      sp.userData.speed = 1.1 + (i % 3) * 0.35;
      group.add(sp);
      this.medallionSparkles.push(sp);
    }

    // Generous invisible click/hover hit disc for reliable interaction
    const hitDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 24),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitDisc.position.z = 0.04;
    hitDisc.userData = { role: 'easterEggMedallion' };
    group.add(hitDisc);
    this.backMedallionHitMesh = hitDisc;
  }

  setMedallionHover(isHovered) {
    this.medallionHover = isHovered ? 1 : 0;
  }

  getInteractiveMeshes() {
    if (this.openProgress < 0.5) {
      return [this.backMedallionHitMesh, this.frontCoverMesh, this.backCoverMesh];
    }
    const meshes = [];
    const rightIdx = this.getActiveRightSheetIndex();
    const leftIdx = this.getActiveLeftSheetIndex();
    if (rightIdx !== -1) {
      meshes.push(this.sheets[rightIdx].frontMesh);
    } else {
      // On the last spread, the right side is the Inside Back Cover (clicking/dragging closes the book)
      meshes.push(this.backCoverMesh);
    }
    if (leftIdx !== -1) {
      meshes.push(this.sheets[leftIdx].backMesh);
    } else {
      // On the first spread, the left side is the Inside Front Cover (clicking/dragging closes the book)
      meshes.push(this.frontCoverMesh);
    }
    return meshes;
  }

  update(dt) {
    const smooth = 1 - Math.exp(-6.5 * dt);
    const pageSmooth = 1 - Math.exp(-7.5 * dt);

    const targetOpen = this.targetSpread > 0 ? 1 : 0;
    this.openProgress = THREE.MathUtils.lerp(this.openProgress, targetOpen, smooth);

    // Animate glowing golden easter-egg medallion on the back cover
    if (this.backMedallionGroup) {
      this.medallionTime += dt;
      const t = this.medallionTime;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
      const hoverBoost = this.medallionHover * 0.85;
      const closedFade = 1 - THREE.MathUtils.clamp(this.openProgress * 2.5, 0, 1);

      this.medallionRingMat.emissiveIntensity = (0.55 + pulse * 0.55 + hoverBoost) * closedFade;
      this.medallionGemMat.emissiveIntensity = (0.85 + pulse * 0.85 + hoverBoost * 1.1) * closedFade;
      this.medallionGem.rotation.z = t * (0.65 + this.medallionHover * 1.4);

      const glowScale = 0.88 + pulse * 0.22 + this.medallionHover * 0.3;
      this.medallionGlowSprite.scale.set(glowScale, glowScale, 1);
      this.medallionGlowSprite.material.opacity = (0.48 + pulse * 0.34 + this.medallionHover * 0.25) * closedFade;
      this.backMedallionGroup.visible = closedFade > 0.02;

      this.medallionSparkles.forEach((sp, i) => {
        const a = sp.userData.angleOffset + t * sp.userData.speed;
        const r = sp.userData.radius + Math.sin(t * 2.2 + i) * 0.025;
        sp.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.03 + Math.sin(t * 3 + i) * 0.025);
        sp.rotation.z = t * 2.5;
        sp.material.opacity = (0.45 + 0.5 * Math.sin(t * 4.2 + i * 1.7)) * closedFade;
      });
    }

    for (let i = 0; i < this.sheets.length; i++) {
      if (this.dragState && this.dragState.sheetIndex === i) continue;
      // Slight cascade stagger when jumping across multiple chapters
      const diff = Math.abs(this.sheetTarget[i] - this.sheetProgress[i]);
      if (diff > 0.0005) {
        this.sheetProgress[i] = THREE.MathUtils.lerp(this.sheetProgress[i], this.sheetTarget[i], pageSmooth);
      } else {
        this.sheetProgress[i] = this.sheetTarget[i];
      }
    }

    this._updateBookGeometry(dt);
  }

  _updateBookGeometry() {
    const { coverW, coverT, thickness } = BOOK_DIMS;
    const halfT = thickness / 2;
    const op = this.openProgress;

    // Shift bookCenterGroup so closed book spins around its exact visual center,
    // while open book centers its spine at x = 0!
    this.bookCenterGroup.position.x = THREE.MathUtils.lerp(-coverW / 2, 0, op);

    // Front cover swings open to a flat 181° (slightly reclined so it NEVER clips left pages!)
    const coverAngle = -op * Math.PI * 1.006;
    this.frontCoverPivot.rotation.y = coverAngle;

    // Both inside cover faces align on the exact same plane z = -halfT when open
    const openCoverPlaneZ = -halfT;
    this.frontCoverPivot.position.z = THREE.MathUtils.lerp(halfT, openCoverPlaneZ, op);
    this.backCoverPivot.position.z = THREE.MathUtils.lerp(-halfT, openCoverPlaneZ, op);

    // Unlatch the two brass clasps as the book opens
    this.clasps.forEach((latch) => {
      latch.rotation.y = op * 1.55;
    });

    // Spine and its 5 raised bands tuck cleanly behind the open cover plane so they never poke through the gutter
    this.spineGroup.position.z = THREE.MathUtils.lerp(0, openCoverPlaneZ - coverT * 1.35, op);
    this.spineGroup.scale.x = THREE.MathUtils.lerp(1, 0.45, op);
    this.spineGroup.scale.z = THREE.MathUtils.lerp(1, 0.28, op);

    // Compute how many pages are on the left vs right
    const n = this.sheets.length;
    let flippedSum = 0;
    for (let i = 0; i < n; i++) flippedSum += this.sheetProgress[i];
    const leftRatio = flippedSum / n;
    const rightRatio = 1 - leftRatio;

    // Adjust right & left page block thickness dynamically on top of openCoverPlaneZ
    const blockBaseZ = openCoverPlaneZ + 0.012;
    const closedBlockScale = 1;
    const openRightScale = Math.max(0.05, rightRatio * 0.42);
    const rightScaleZ = THREE.MathUtils.lerp(closedBlockScale, openRightScale, op);
    this.rightPageBlock.scale.z = rightScaleZ;
    this.rightPageBlock.position.z = THREE.MathUtils.lerp(
      0,
      blockBaseZ + (thickness * 0.86 * rightScaleZ) / 2,
      op
    );

    if (op > 0.18 && leftRatio > 0.02) {
      this.leftPageBlock.visible = true;
      const openLeftScale = Math.max(0.04, leftRatio * 0.42) * op;
      this.leftPageBlock.scale.z = openLeftScale;
      this.leftPageBlock.position.z = blockBaseZ + (thickness * 0.86 * openLeftScale) / 2;
    } else {
      this.leftPageBlock.visible = false;
    }

    // Show interactive curved sheets only once cover has cleared them
    this.sheetsGroup.visible = op > 0.12;

    if (this.sheetsGroup.visible) {
      const stackTopRight = this.rightPageBlock.position.z + (thickness * 0.86 * rightScaleZ) / 2 + 0.02;
      const stackTopLeft =
        (this.leftPageBlock.visible
          ? this.leftPageBlock.position.z + (thickness * 0.86 * this.leftPageBlock.scale.z) / 2
          : blockBaseZ + 0.015) + 0.02;

      for (let i = 0; i < n; i++) {
        const sheet = this.sheets[i];
        const p = this.sheetProgress[i];
        // Stacking order: sheet 0 is on top on the right, sheet n-1 is on top on the left
        const zRight = stackTopRight + (n - 1 - i) * 0.009;
        const zLeft = stackTopLeft + i * 0.009;

        deformSheetGeometry(sheet.frontGeo, p, zRight, zLeft, this.hoverCurl[i]);
        deformSheetGeometry(sheet.backGeo, p, zRight, zLeft, this.hoverCurl[i]);
      }
    }
  }
}
