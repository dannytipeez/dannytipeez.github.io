import * as THREE from 'three';

function createBrushedMetalTextures() {
  const w = 512;
  const h = 512;

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const ctx = diffCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d');

  // Brushed stainless-steel metallic base
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#c8ced4');
  grad.addColorStop(0.5, '#dde2e7');
  grad.addColorStop(1, '#aeb5bc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = '#525252';
  rctx.fillRect(0, 0, w, h);

  // Fine horizontal brushed steel lines
  for (let y = 0; y < h; y++) {
    const v = 175 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5}, 0.24)`;
    ctx.fillRect(0, y, w, 1);

    const rv = 45 + Math.floor(Math.random() * 65);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(0, y, w, 1);
  }

  // Subtle realistic micro-scuffs on steel
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 18 + Math.random() * 65;
    const ang = (Math.random() - 0.5) * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

function createOctagonShape(w, h, cut) {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + cut, hh);
  s.lineTo(hw - cut, hh);
  s.lineTo(hw, hh - cut);
  s.lineTo(hw, -hh + cut);
  s.lineTo(hw - cut, -hh);
  s.lineTo(-hw + cut, -hh);
  s.lineTo(-hw, -hh + cut);
  s.lineTo(-hw, hh - cut);
  s.closePath();
  return s;
}

// 7-segment digit map: [a(top), b(tr), c(br), d(bot), e(bl), f(tl), g(mid)]
const SEG_MAP = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

function drawSevenSegmentDigit(ctx, ch, x, y, w, h, thick, onColor, offColor) {
  const segs = SEG_MAP[ch] || SEG_MAP[' '];
  const t = thick;
  const halfH = h / 2;
  const pad = t * 0.35;

  const drawH = (sx, sy, sw, active) => {
    ctx.fillStyle = active ? onColor : offColor;
    ctx.beginPath();
    ctx.moveTo(sx + t * 0.5, sy);
    ctx.lineTo(sx + sw - t * 0.5, sy);
    ctx.lineTo(sx + sw, sy + t * 0.5);
    ctx.lineTo(sx + sw - t * 0.5, sy + t);
    ctx.lineTo(sx + t * 0.5, sy + t);
    ctx.lineTo(sx, sy + t * 0.5);
    ctx.closePath();
    ctx.fill();
  };

  const drawV = (sx, sy, sh, active) => {
    ctx.fillStyle = active ? onColor : offColor;
    ctx.beginPath();
    ctx.moveTo(sx + t * 0.5, sy);
    ctx.lineTo(sx + t, sy + t * 0.5);
    ctx.lineTo(sx + t, sy + sh - t * 0.5);
    ctx.lineTo(sx + t * 0.5, sy + sh);
    ctx.lineTo(sx, sy + sh - t * 0.5);
    ctx.lineTo(sx, sy + t * 0.5);
    ctx.closePath();
    ctx.fill();
  };

  // Slight retro italic slant
  ctx.save();
  ctx.transform(1, 0, -0.09, 1, x, y);
  drawH(pad, 0, w - pad * 2, segs[0]); // a
  drawV(w - t, pad, halfH - pad * 1.4, segs[1]); // b
  drawV(w - t, halfH + pad * 0.4, halfH - pad * 1.4, segs[2]); // c
  drawH(pad, h - t, w - pad * 2, segs[3]); // d
  drawV(0, halfH + pad * 0.4, halfH - pad * 1.4, segs[4]); // e
  drawV(0, pad, halfH - pad * 1.4, segs[5]); // f
  drawH(pad, halfH - t * 0.5, w - pad * 2, segs[6]); // g
  ctx.restore();
}

const DAYS_2 = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export class Watch3D {
  constructor() {
    this.root = new THREE.Group();
    this.buttons = {};
    this.buttonPressAnim = { light: 0, mode: 0, startStop: 0 };

    // Watch functional state
    this.mode = 'clock'; // 'clock' | 'stopwatch'
    this.is24H = true;
    this.backlightOn = false;
    this.backlightTimer = 0;
    this.swRunning = false;
    this.swElapsedMs = 0;
    this.lastFrameTime = performance.now();
    this.lastClockRender = 0;

    this._initFaceCanvas();
    this._buildWatch();
    this._drawFace();
  }

  _initFaceCanvas() {
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 1024;
    this.faceCanvas.height = 1024;
    this.faceCtx = this.faceCanvas.getContext('2d');

    this.faceTexture = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTexture.colorSpace = THREE.SRGBColorSpace;
    this.faceTexture.anisotropy = 8;

    this.emissiveCanvas = document.createElement('canvas');
    this.emissiveCanvas.width = 512;
    this.emissiveCanvas.height = 512;
    this.emissiveCtx = this.emissiveCanvas.getContext('2d');
    this.emissiveTexture = new THREE.CanvasTexture(this.emissiveCanvas);
    this.emissiveTexture.colorSpace = THREE.SRGBColorSpace;
  }

  _buildWatch() {
    const metalTex = createBrushedMetalTextures();

    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: '#d4dae0',
      map: metalTex.map,
      roughnessMap: metalTex.roughnessMap,
      metalness: 0.92,
      roughness: 0.28,
    });

    const polishedSteelMat = new THREE.MeshStandardMaterial({
      color: '#e6ebf0',
      metalness: 0.96,
      roughness: 0.14,
    });

    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: '#7f8790',
      map: metalTex.map,
      metalness: 0.88,
      roughness: 0.36,
    });

    // 1. Octagonal Stainless-Steel Case
    const caseW = 2.34;
    const caseH = 2.48;
    const caseCut = 0.44;
    const caseDepth = 0.48;

    const caseShape = createOctagonShape(caseW, caseH, caseCut);
    const caseGeo = new THREE.ExtrudeGeometry(caseShape, {
      depth: caseDepth,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.055,
      bevelSegments: 3,
    });
    caseGeo.center();

    const caseMesh = new THREE.Mesh(caseGeo, brushedSteelMat);
    caseMesh.castShadow = true;
    caseMesh.receiveShadow = true;
    this.root.add(caseMesh);

    // Raised polished front bezel rim
    const bezelOuter = createOctagonShape(caseW - 0.06, caseH - 0.06, caseCut - 0.02);
    const bezelInner = createOctagonShape(caseW - 0.22, caseH - 0.22, caseCut - 0.06);
    bezelOuter.holes.push(bezelInner);
    const bezelGeo = new THREE.ExtrudeGeometry(bezelOuter, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    const bezelMesh = new THREE.Mesh(bezelGeo, polishedSteelMat);
    bezelMesh.position.z = caseDepth / 2 + 0.03;
    this.root.add(bezelMesh);

    // 2. Glossy Black Faceplate + Live 7-Segment LCD
    const faceW = caseW - 0.2;
    const faceH = caseH - 0.2;
    const faceShape = createOctagonShape(faceW, faceH, caseCut - 0.05);
    const faceGeo = new THREE.ShapeGeometry(faceShape);
    // Normalize UVs cleanly to [0, 1] across faceW x faceH
    const fPos = faceGeo.attributes.position;
    const fUv = faceGeo.attributes.uv;
    for (let i = 0; i < fPos.count; i++) {
      fUv.setXY(i, (fPos.getX(i) + faceW / 2) / faceW, (fPos.getY(i) + faceH / 2) / faceH);
    }

    this.faceMat = new THREE.MeshStandardMaterial({
      map: this.faceTexture,
      emissive: new THREE.Color('#38ffe2'),
      emissiveMap: this.emissiveTexture,
      emissiveIntensity: 0,
      roughness: 0.16,
      metalness: 0.08,
    });
    const faceMesh = new THREE.Mesh(faceGeo, this.faceMat);
    faceMesh.position.z = caseDepth / 2 + 0.056;
    this.root.add(faceMesh);

    // Subtle glass crystal lens above faceplate
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.12,
      roughness: 0.05,
      metalness: 0.05,
      reflectivity: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const glassMesh = new THREE.Mesh(faceGeo, glassMat);
    glassMesh.position.z = caseDepth / 2 + 0.082;
    this.root.add(glassMesh);

    // 3. Stainless-Steel Caseback Plate
    const backShape = createOctagonShape(caseW - 0.28, caseH - 0.28, caseCut - 0.08);
    const backGeo = new THREE.ExtrudeGeometry(backShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    const backPlate = new THREE.Mesh(backGeo, darkSteelMat);
    backPlate.position.z = -caseDepth / 2 - 0.075;
    this.root.add(backPlate);

    // 4. Tapered Top & Bottom Lugs
    const lugGeo = new THREE.BoxGeometry(1.56, 0.34, 0.36);
    [-1, 1].forEach((dir) => {
      const lug = new THREE.Mesh(lugGeo, brushedSteelMat);
      lug.position.set(0, dir * (caseH / 2 + 0.12), -0.04);
      lug.rotation.x = dir * 0.14;
      this.root.add(lug);
    });

    // 5. Three Interactive Metallic Side Pushers (LIGHT, MODE, START/STOP)
    const addPusher = (name, xSign, yPos) => {
      const group = new THREE.Group();
      group.position.set(xSign * (caseW / 2 + 0.04), yPos, 0.0);

      // Collar
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.115, 0.1, 18),
        darkSteelMat
      );
      collar.rotation.z = Math.PI / 2;
      group.add(collar);

      // Pushable cap
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.082, 0.16, 18),
        polishedSteelMat
      );
      cap.rotation.z = Math.PI / 2;
      cap.position.x = xSign * 0.07;
      cap.userData = { watchButton: name };
      group.add(cap);

      // Generous invisible click target around button so clicking in 3D is effortless
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 12),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.position.x = xSign * 0.08;
      hit.userData = { watchButton: name };
      group.add(hit);

      this.root.add(group);
      this.buttons[name] = { group, cap, hit, baseX: xSign * 0.07, xSign };
    };

    addPusher('light', -1, 0.56);
    addPusher('mode', -1, -0.56);
    addPusher('startStop', 1, -0.56);

    // 6. Articulated 3-Link Brushed Stainless-Steel Bracelet (Top & Bottom)
    const buildStrapSide = (dir) => {
      const numLinks = 9;
      let curY = dir * (caseH / 2 + 0.25);
      let curZ = -0.06;
      let curAngle = dir * 0.22;

      for (let i = 0; i < numLinks; i++) {
        const t = i / (numLinks - 1);
        const totalW = THREE.MathUtils.lerp(1.48, 1.08, Math.pow(t, 0.82));
        const linkH = 0.31;
        const linkD = 0.145;
        const centerW = totalW * 0.44;
        const sideW = totalW * 0.26;
        const gap = totalW * 0.02;

        const linkGroup = new THREE.Group();
        linkGroup.position.set(0, curY, curZ);
        linkGroup.rotation.x = curAngle;

        const centerLink = new THREE.Mesh(
          new THREE.BoxGeometry(centerW, linkH - 0.028, linkD),
          polishedSteelMat
        );
        centerLink.position.z = 0.012;
        linkGroup.add(centerLink);

        const leftLink = new THREE.Mesh(
          new THREE.BoxGeometry(sideW, linkH - 0.022, linkD * 0.92),
          brushedSteelMat
        );
        leftLink.position.x = -(centerW / 2 + gap + sideW / 2);
        linkGroup.add(leftLink);

        const rightLink = new THREE.Mesh(
          new THREE.BoxGeometry(sideW, linkH - 0.022, linkD * 0.92),
          brushedSteelMat
        );
        rightLink.position.x = centerW / 2 + gap + sideW / 2;
        linkGroup.add(rightLink);

        // Dark recessed pin shadow between links
        const pin = new THREE.Mesh(
          new THREE.BoxGeometry(totalW * 0.92, 0.03, linkD * 0.65),
          darkSteelMat
        );
        pin.position.y = dir * (linkH / 2);
        linkGroup.add(pin);

        this.root.add(linkGroup);

        // Advance along natural wrist curve
        curY += dir * Math.cos(Math.abs(curAngle)) * (linkH + 0.012);
        curZ -= Math.sin(Math.abs(curAngle)) * (linkH + 0.012);
        curAngle += dir * 0.145;
      }
    };

    buildStrapSide(1);
    buildStrapSide(-1);
  }

  getButtonHitMeshes() {
    return Object.values(this.buttons).flatMap((b) => [b.hit, b.cap]);
  }

  pressButton(name) {
    if (!this.buttons[name]) return;
    this.buttonPressAnim[name] = 1;

    if (name === 'light') {
      if (this.mode === 'stopwatch' && !this.swRunning && this.swElapsedMs > 0) {
        this.swElapsedMs = 0;
      } else {
        this.backlightOn = !this.backlightOn;
        this.backlightTimer = this.backlightOn ? 4.5 : 0;
      }
    } else if (name === 'mode') {
      this.mode = this.mode === 'clock' ? 'stopwatch' : 'clock';
    } else if (name === 'startStop') {
      if (this.mode === 'clock') {
        this.is24H = !this.is24H;
      } else {
        this.swRunning = !this.swRunning;
      }
    }

    this._drawFace();
  }

  _drawFace() {
    const ctx = this.faceCtx;
    const W = 1024;
    const H = 1024;

    // 1. Glossy black faceplate base
    ctx.fillStyle = '#08090b';
    ctx.fillRect(0, 0, W, H);

    // Subtle vintage radial sheen
    const sheen = ctx.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.04)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);

    // 2. Crisp white octagonal border line (matching the uploaded watch)
    const pad = 42;
    const cut = 148;
    ctx.strokeStyle = '#d6dce2';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(pad + cut, pad);
    ctx.lineTo(W - pad - cut, pad);
    ctx.lineTo(W - pad, pad + cut);
    ctx.lineTo(W - pad, H - pad - cut);
    ctx.lineTo(W - pad - cut, H - pad);
    ctx.lineTo(pad + cut, H - pad);
    ctx.lineTo(pad, H - pad - cut);
    ctx.lineTo(pad, pad + cut);
    ctx.closePath();
    ctx.stroke();

    // 3. Brand Typography: RISTO + ALARM CHRONO + ElectroLuminescence + WATER RESIST
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e4e9ee';
    ctx.font = '700 76px "Inter", Arial, sans-serif';
    ctx.fillText('RISTO', 132, 174);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfd5dc';
    ctx.font = '600 32px "Inter", Arial, sans-serif';
    ctx.fillText('ALARM CHRONO', W - 132, 162);

    ctx.strokeStyle = '#9aa2ab';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W - 418, 194);
    ctx.lineTo(W - 132, 194);
    ctx.stroke();

    // ElectroLuminescence italic script
    ctx.textAlign = 'center';
    ctx.fillStyle = this.backlightOn ? '#78fff0' : '#d2d8de';
    ctx.font = 'italic 500 34px "Inter", Arial, sans-serif';
    ctx.fillText('ElectroLuminescence', W / 2, 266);

    // WATER RESIST at bottom
    ctx.fillStyle = '#d6dce2';
    ctx.font = '600 40px "Inter", Arial, sans-serif';
    ctx.fillText('WATER RESIST', W / 2, 792);

    // Side button labels (vertical)
    const drawVerticalLabel = (text, x, y, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = '#cfd5dc';
      ctx.font = '600 24px "Inter", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };
    drawVerticalLabel('● LIGHT', 96, 404, Math.PI / 2);
    drawVerticalLabel('MODE ●', 96, 608, Math.PI / 2);
    drawVerticalLabel('● START/STOP', W - 96, 514, -Math.PI / 2);

    // 4. Recessed Retro LCD Window
    const lcdX = 166;
    const lcdY = 334;
    const lcdW = W - 332;
    const lcdH = 344;
    const lcdR = 26;

    const roundRectPath = (c, x, y, w, h, r) => {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    };

    // Outer recessed bezel
    ctx.fillStyle = '#1b1d18';
    roundRectPath(ctx, lcdX - 8, lcdY - 8, lcdW + 16, lcdH + 16, lcdR + 4);
    ctx.fill();

    // LCD background (classic olive-green normally, luminous cyan-teal when LIGHT is on!)
    const lcdGrad = ctx.createLinearGradient(lcdX, lcdY, lcdX, lcdY + lcdH);
    if (this.backlightOn) {
      lcdGrad.addColorStop(0, '#5dfff0');
      lcdGrad.addColorStop(0.5, '#3ef2dc');
      lcdGrad.addColorStop(1, '#26ccb8');
    } else {
      lcdGrad.addColorStop(0, '#9ea46a');
      lcdGrad.addColorStop(0.5, '#adb379');
      lcdGrad.addColorStop(1, '#929861');
    }
    ctx.fillStyle = lcdGrad;
    roundRectPath(ctx, lcdX, lcdY, lcdW, lcdH, lcdR);
    ctx.fill();

    // Subtle inner top shadow inside recessed LCD
    ctx.save();
    roundRectPath(ctx, lcdX, lcdY, lcdW, lcdH, lcdR);
    ctx.clip();
    const innerSh = ctx.createLinearGradient(lcdX, lcdY, lcdX, lcdY + 34);
    innerSh.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
    innerSh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = innerSh;
    ctx.fillRect(lcdX, lcdY, lcdW, 34);
    ctx.restore();

    // 5. Render Live Time (or Stopwatch) in crisp 7-segment LCD digits!
    const onColor = this.backlightOn ? '#092420' : '#181c12';
    const offColor = this.backlightOn ? 'rgba(9, 36, 32, 0.08)' : 'rgba(24, 28, 18, 0.08)';

    const now = new Date();
    let topLabelLeft = this.is24H ? '24H' : now.getHours() >= 12 ? 'PM' : 'AM';
    let dayText = DAYS_2[now.getDay()];
    let dateText = String(now.getDate()).padStart(2, '0');
    let mainA = '';
    let mainB = '';
    let subC = '';
    let showColon = true;

    if (this.mode === 'clock') {
      let hrs = now.getHours();
      if (!this.is24H) {
        hrs = hrs % 12 || 12;
      }
      mainA = this.is24H ? String(hrs).padStart(2, '0') : String(hrs).padStart(2, ' ');
      mainB = String(now.getMinutes()).padStart(2, '0');
      subC = String(now.getSeconds()).padStart(2, '0');
      showColon = now.getMilliseconds() < 550;
    } else {
      topLabelLeft = 'ST';
      dayText = this.swRunning ? 'RN' : 'SP';
      dateText = '00';
      const totalSec = Math.floor(this.swElapsedMs / 1000);
      const mins = Math.floor(totalSec / 60) % 60;
      const secs = totalSec % 60;
      const cs = Math.floor((this.swElapsedMs % 1000) / 10);
      mainA = String(mins).padStart(2, '0');
      mainB = String(secs).padStart(2, '0');
      subC = String(cs).padStart(2, '0');
      showColon = true;
    }

    // Small LCD top indicators: 24H / Day / Date
    ctx.fillStyle = onColor;
    ctx.textAlign = 'left';
    ctx.font = '700 32px "Inter", monospace';
    ctx.fillText(topLabelLeft, lcdX + 46, lcdY + 114);

    ctx.font = '700 62px "Inter", monospace';
    ctx.fillText(dayText, lcdX + 216, lcdY + 78);

    // Date in 7-segment digits top-right
    drawSevenSegmentDigit(ctx, dateText[0], lcdX + 452, lcdY + 42, 46, 74, 9, onColor, offColor);
    drawSevenSegmentDigit(ctx, dateText[1], lcdX + 514, lcdY + 42, 46, 74, 9, onColor, offColor);

    // Main HH : MM in large 7-segment digits
    const bigY = lcdY + 148;
    const bigW = 78;
    const bigH = 148;
    const bigT = 16;

    drawSevenSegmentDigit(ctx, mainA[0], lcdX + 54, bigY, bigW, bigH, bigT, onColor, offColor);
    drawSevenSegmentDigit(ctx, mainA[1], lcdX + 150, bigY, bigW, bigH, bigT, onColor, offColor);

    // Blinking colon
    ctx.fillStyle = showColon ? onColor : offColor;
    ctx.fillRect(lcdX + 248, bigY + 38, 16, 18);
    ctx.fillRect(lcdX + 244, bigY + 94, 16, 18);

    drawSevenSegmentDigit(ctx, mainB[0], lcdX + 284, bigY, bigW, bigH, bigT, onColor, offColor);
    drawSevenSegmentDigit(ctx, mainB[1], lcdX + 380, bigY, bigW, bigH, bigT, onColor, offColor);

    // Smaller SS (seconds / centiseconds) on the right
    const secY = lcdY + 188;
    const secW = 54;
    const secH = 108;
    const secT = 11;
    drawSevenSegmentDigit(ctx, subC[0], lcdX + 482, secY, secW, secH, secT, onColor, offColor);
    drawSevenSegmentDigit(ctx, subC[1], lcdX + 550, secY, secW, secH, secT, onColor, offColor);

    this.faceTexture.needsUpdate = true;

    // Update emissive mask (only the LCD window glows when backlight is ON)
    const ectx = this.emissiveCtx;
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);
    if (this.backlightOn) {
      ectx.fillStyle = '#5cfff0';
      roundRectPath(ectx, lcdX / 2, lcdY / 2, lcdW / 2, lcdH / 2, lcdR / 2);
      ectx.fill();
    }
    this.emissiveTexture.needsUpdate = true;
    this.faceMat.emissiveIntensity = this.backlightOn ? 0.58 : 0;
  }

  update(dt) {
    const now = performance.now();

    if (this.swRunning) {
      this.swElapsedMs += dt * 1000;
    }

    if (this.backlightOn && this.backlightTimer > 0) {
      this.backlightTimer -= dt;
      if (this.backlightTimer <= 0) {
        this.backlightOn = false;
        this._drawFace();
      }
    }

    // Animate physical button depression spring-back
    Object.keys(this.buttons).forEach((name) => {
      if (this.buttonPressAnim[name] > 0) {
        this.buttonPressAnim[name] = Math.max(0, this.buttonPressAnim[name] - dt * 5.5);
        const b = this.buttons[name];
        const pushIn = Math.sin(this.buttonPressAnim[name] * Math.PI) * 0.055;
        b.cap.position.x = b.baseX - b.xSign * pushIn;
      }
    });

    // Redraw LCD at ~15fps for stopwatch or ~5fps for live blinking clock
    const interval = this.mode === 'stopwatch' && this.swRunning ? 50 : 200;
    if (now - this.lastClockRender >= interval) {
      this.lastClockRender = now;
      this._drawFace();
    }
  }

  dispose() {
    this.faceTexture.dispose();
    this.emissiveTexture.dispose();
  }
}
