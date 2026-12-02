import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawLeatherBase(ctx, w, h, seed = 42) {
  const rand = mulberry32(seed);

  // Rich reddish-brown distressed leather gradient matching the reference book
  const baseGrad = ctx.createRadialGradient(w * 0.48, h * 0.45, w * 0.08, w * 0.5, h * 0.5, w * 0.85);
  baseGrad.addColorStop(0, '#8f4733');
  baseGrad.addColorStop(0.45, '#733422');
  baseGrad.addColorStop(0.8, '#552316');
  baseGrad.addColorStop(1, '#3b170e');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Organic mottled leather patina blotches (warm highlights + dark aged patches)
  for (let i = 0; i < 160; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 30 + rand() * 140;
    const isLight = rand() > 0.45;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    if (isLight) {
      g.addColorStop(0, `rgba(186, 122, 96, ${0.05 + rand() * 0.1})`);
      g.addColorStop(1, 'rgba(186, 122, 96, 0)');
    } else {
      g.addColorStop(0, `rgba(38, 12, 6, ${0.06 + rand() * 0.12})`);
      g.addColorStop(1, 'rgba(38, 12, 6, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine leather grain speckles & pores
  for (let i = 0; i < 18000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const size = 0.8 + rand() * 2.2;
    const bright = rand() > 0.52;
    ctx.fillStyle = bright
      ? `rgba(210, 150, 122, ${0.03 + rand() * 0.06})`
      : `rgba(28, 9, 4, ${0.05 + rand() * 0.09})`;
    ctx.fillRect(x, y, size, size);
  }

  // Subtle distressed creases & age scratches
  ctx.lineCap = 'round';
  for (let i = 0; i < 65; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 20 + rand() * 110;
    const angle = rand() * Math.PI * 2;
    ctx.strokeStyle =
      rand() > 0.45
        ? `rgba(195, 138, 114, ${0.05 + rand() * 0.08})`
        : `rgba(30, 10, 5, ${0.08 + rand() * 0.1})`;
    ctx.lineWidth = 0.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * len * 0.5 + (rand() - 0.5) * 18,
      y + Math.sin(angle) * len * 0.5 + (rand() - 0.5) * 18,
      x + Math.cos(angle) * len,
      y + Math.sin(angle) * len
    );
    ctx.stroke();
  }

  // Darkened edge burnishing
  const edgeGrad = ctx.createLinearGradient(0, 0, w, 0);
  edgeGrad.addColorStop(0, 'rgba(22, 7, 3, 0.48)');
  edgeGrad.addColorStop(0.08, 'rgba(22, 7, 3, 0)');
  edgeGrad.addColorStop(0.92, 'rgba(22, 7, 3, 0)');
  edgeGrad.addColorStop(1, 'rgba(22, 7, 3, 0.35)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, w, h);

  const vEdgeGrad = ctx.createLinearGradient(0, 0, 0, h);
  vEdgeGrad.addColorStop(0, 'rgba(22, 7, 3, 0.38)');
  vEdgeGrad.addColorStop(0.06, 'rgba(22, 7, 3, 0)');
  vEdgeGrad.addColorStop(0.94, 'rgba(22, 7, 3, 0)');
  vEdgeGrad.addColorStop(1, 'rgba(22, 7, 3, 0.42)');
  ctx.fillStyle = vEdgeGrad;
  ctx.fillRect(0, 0, w, h);
}

function drawTooledFrame(ctx, bumpCtx, w, h, isFront = true) {
  const m1 = 72; // outer border inset
  const m2 = 128; // inner border inset
  const leftShift = isFront ? 22 : -22; // account for spine hinge side

  const x1 = m1 + Math.max(0, leftShift);
  const y1 = m1;
  const bw1 = w - m1 * 2 - Math.abs(leftShift);
  const bh1 = h - m1 * 2;

  const x2 = m2 + Math.max(0, leftShift);
  const y2 = m2;
  const bw2 = w - m2 * 2 - Math.abs(leftShift);
  const bh2 = h - m2 * 2;

  // Helper to draw blind-tooled recessed line on both diffuse and bump
  const drawRecessedRect = (x, y, rw, rh, lw) => {
    ctx.strokeStyle = 'rgba(28, 9, 4, 0.72)';
    ctx.lineWidth = lw;
    ctx.strokeRect(x, y, rw, rh);

    ctx.strokeStyle = 'rgba(215, 162, 134, 0.25)';
    ctx.lineWidth = lw * 0.5;
    ctx.strokeRect(x + 2, y + 2, rw - 4, rh - 4);

    bumpCtx.strokeStyle = '#383838';
    bumpCtx.lineWidth = lw + 1;
    bumpCtx.strokeRect(x, y, rw, rh);
  };

  drawRecessedRect(x1, y1, bw1, bh1, 6);
  drawRecessedRect(x1 + 12, y1 + 12, bw1 - 24, bh1 - 24, 3);
  drawRecessedRect(x2, y2, bw2, bh2, 5);
  drawRecessedRect(x2 + 10, y2 + 10, bw2 - 20, bh2 - 20, 2.5);

  // Decorative cross-hatched blind-tooled pattern between outer and inner frames
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 12, 6, 0.45)';
  ctx.lineWidth = 2;
  bumpCtx.save();
  bumpCtx.strokeStyle = '#505050';
  bumpCtx.lineWidth = 2;

  const step = 22;
  // Top and bottom bands
  for (let x = x1 + 56; x < x1 + bw1 - 56; x += step) {
    // top band
    ctx.beginPath();
    ctx.moveTo(x, y1 + 20);
    ctx.lineTo(x + 12, y2 - 10);
    ctx.moveTo(x + 12, y1 + 20);
    ctx.lineTo(x, y2 - 10);
    ctx.stroke();

    bumpCtx.beginPath();
    bumpCtx.moveTo(x, y1 + 20);
    bumpCtx.lineTo(x + 12, y2 - 10);
    bumpCtx.stroke();

    // bottom band
    ctx.beginPath();
    ctx.moveTo(x, y2 + bh2 + 10);
    ctx.lineTo(x + 12, y1 + bh1 - 20);
    ctx.moveTo(x + 12, y2 + bh2 + 10);
    ctx.lineTo(x, y1 + bh1 - 20);
    ctx.stroke();

    bumpCtx.beginPath();
    bumpCtx.moveTo(x, y2 + bh2 + 10);
    bumpCtx.lineTo(x + 12, y1 + bh1 - 20);
    bumpCtx.stroke();
  }

  // Left and right bands
  for (let y = y1 + 56; y < y1 + bh1 - 56; y += step) {
    ctx.beginPath();
    ctx.moveTo(x1 + 20, y);
    ctx.lineTo(x2 - 10, y + 12);
    ctx.moveTo(x2 - 10, y);
    ctx.lineTo(x1 + 20, y + 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2 + bw2 + 10, y);
    ctx.lineTo(x1 + bw1 - 20, y + 12);
    ctx.moveTo(x1 + bw1 - 20, y);
    ctx.lineTo(x2 + bw2 + 10, y + 12);
    ctx.stroke();
  }
  ctx.restore();
  bumpCtx.restore();

  // Corner stamped medallions & subtle worn silver/ivory corner highlights (like the reference image)
  const corners = [
    [x1 + 28, y1 + 28],
    [x1 + bw1 - 28, y1 + 28],
    [x1 + 28, y1 + bh1 - 28],
    [x1 + bw1 - 28, y1 + bh1 - 28],
  ];
  corners.forEach(([cx, cy], idx) => {
    ctx.save();
    ctx.translate(cx, cy);
    // Recessed rosette
    ctx.fillStyle = 'rgba(30, 10, 5, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();

    // Worn silver-ivory corner diamond flourish (especially visible on bottom-left in photo)
    const glowAlpha = idx === 2 ? 0.72 : 0.32;
    ctx.fillStyle = `rgba(232, 224, 212, ${glowAlpha})`;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    bumpCtx.fillStyle = '#c8c8c8';
    bumpCtx.beginPath();
    bumpCtx.arc(cx, cy, 10, 0, Math.PI * 2);
    bumpCtx.fill();
  });

  // Inner small blind-tooled rosettes/studs in the central field (matching the photo)
  const cx = x2 + bw2 / 2;
  const cy = y2 + bh2 / 2;
  const ornaments = [
    [cx - 170, cy - 175],
    [cx + 170, cy - 175],
    [cx - 170, cy + 175],
    [cx + 170, cy + 175],
  ];
  ornaments.forEach(([ox, oy]) => {
    ctx.fillStyle = 'rgba(32, 10, 5, 0.55)';
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 155, 125, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    bumpCtx.fillStyle = '#404040';
    bumpCtx.beginPath();
    bumpCtx.arc(ox, oy, 9, 0, Math.PI * 2);
    bumpCtx.fill();
  });

  // Delicate decorative rule above and below the title area
  const drawOrnamentRule = (ry) => {
    ctx.strokeStyle = 'rgba(32, 10, 5, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 165, ry);
    ctx.lineTo(cx + 165, ry);
    ctx.stroke();

    ctx.fillStyle = 'rgba(195, 145, 95, 0.45)';
    ctx.beginPath();
    ctx.moveTo(cx, ry - 9);
    ctx.lineTo(cx + 12, ry);
    ctx.lineTo(cx, ry + 9);
    ctx.lineTo(cx - 12, ry);
    ctx.closePath();
    ctx.fill();

    bumpCtx.strokeStyle = '#3a3a3a';
    bumpCtx.lineWidth = 4;
    bumpCtx.beginPath();
    bumpCtx.moveTo(cx - 165, ry);
    bumpCtx.lineTo(cx + 165, ry);
    bumpCtx.stroke();
  };

  drawOrnamentRule(cy - 220);
  drawOrnamentRule(cy + 220);

  return { cx, cy, bw2, bh2 };
}

export function createCoverTextures({ title = 'Welcome to My World', subtitle = 'PORTFOLIO', isFront = true } = {}) {
  const w = 1024;
  const h = 1440;

  const diffuseCanvas = document.createElement('canvas');
  diffuseCanvas.width = w;
  diffuseCanvas.height = h;
  const ctx = diffuseCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bumpCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const roughCtx = roughCanvas.getContext('2d');

  // Base leather diffuse
  drawLeatherBase(ctx, w, h, isFront ? 101 : 202);

  // Base bump (mid-gray + leather grain noise)
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, w, h);
  const rand = mulberry32(isFront ? 303 : 404);
  for (let i = 0; i < 24000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 100 + Math.floor(rand() * 56);
    bumpCtx.fillStyle = `rgb(${v},${v},${v})`;
    bumpCtx.fillRect(x, y, 2, 2);
  }

  // Base roughness (matte worn leather ~0.78 -> ~200)
  roughCtx.fillStyle = '#cccbc9';
  roughCtx.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 40 + rand() * 140;
    const g = roughCtx.createRadialGradient(x, y, 5, x, y, r);
    g.addColorStop(0, 'rgba(150, 150, 150, 0.25)');
    g.addColorStop(1, 'rgba(150, 150, 150, 0)');
    roughCtx.fillStyle = g;
    roughCtx.beginPath();
    roughCtx.arc(x, y, r, 0, Math.PI * 2);
    roughCtx.fill();
  }

  const { cx, cy } = drawTooledFrame(ctx, bumpCtx, w, h, isFront);

  if (isFront) {
    // Embossed gold gothic blackletter tagline: "Welcome to My World"
    const words = title.split(' ');
    let line1 = title;
    let line2 = '';
    if (words.length >= 3) {
      const splitIdx = Math.ceil(words.length / 2);
      line1 = words.slice(0, splitIdx).join(' ');
      line2 = words.slice(splitIdx).join(' ');
    }

    const drawGoldText = (text, yPos, fontSize, fontFamily) => {
      ctx.save();
      ctx.font = `${fontSize}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Deep embossed shadow in the leather
      ctx.fillStyle = 'rgba(20, 6, 2, 0.85)';
      ctx.fillText(text, cx + 4, yPos + 6);
      ctx.fillText(text, cx - 2, yPos - 2);

      // Rich metallic antique gold leaf gradient
      const goldGrad = ctx.createLinearGradient(cx - 240, yPos - fontSize * 0.6, cx + 240, yPos + fontSize * 0.6);
      goldGrad.addColorStop(0, '#c89530');
      goldGrad.addColorStop(0.28, '#fae082');
      goldGrad.addColorStop(0.5, '#ffeeb0');
      goldGrad.addColorStop(0.72, '#d8a438');
      goldGrad.addColorStop(1, '#9c6c18');

      ctx.fillStyle = goldGrad;
      ctx.shadowColor = 'rgba(255, 215, 110, 0.25)';
      ctx.shadowBlur = 12;
      ctx.fillText(text, cx, yPos);

      // Crisp metallic rim stroke
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 244, 196, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeText(text, cx, yPos);
      ctx.restore();

      // Raised gold on bump map
      bumpCtx.save();
      bumpCtx.font = `${fontSize}px ${fontFamily}`;
      bumpCtx.textAlign = 'center';
      bumpCtx.textBaseline = 'middle';
      bumpCtx.fillStyle = '#ffffff';
      bumpCtx.fillText(text, cx, yPos);
      bumpCtx.restore();

      // Shiny metallic low-roughness on roughness map
      roughCtx.save();
      roughCtx.font = `${fontSize}px ${fontFamily}`;
      roughCtx.textAlign = 'center';
      roughCtx.textBaseline = 'middle';
      roughCtx.fillStyle = '#383838';
      roughCtx.fillText(text, cx, yPos);
      roughCtx.restore();
    };

    if (line2) {
      drawGoldText(line1, cy - 52, 108, '"UnifrakturMaguntia", "Cinzel Decorative", Georgia, serif');
      drawGoldText(line2, cy + 56, 116, '"UnifrakturMaguntia", "Cinzel Decorative", Georgia, serif');
    } else {
      drawGoldText(line1, cy, 110, '"UnifrakturMaguntia", "Cinzel Decorative", Georgia, serif');
    }

    // Subtle gold embossed subtitle below
    if (subtitle) {
      drawGoldText(subtitle.toUpperCase(), cy + 286, 28, '"Cinzel", Georgia, serif');
    }
  } else {
    // Back cover: subtle embossed compass/crest emblem
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(218, 174, 82, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '600 44px "Cinzel Decorative", Georgia, serif';
    ctx.fillStyle = 'rgba(225, 182, 92, 0.55)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', 0, 2);
    ctx.restore();
  }

  const map = new THREE.CanvasTexture(diffuseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  return { map, bumpMap, roughnessMap };
}

export function createSpineTextures() {
  const w = 256;
  const h = 1440;

  const diffuseCanvas = document.createElement('canvas');
  diffuseCanvas.width = w;
  diffuseCanvas.height = h;
  const ctx = diffuseCanvas.getContext('2d');

  drawLeatherBase(ctx, w, h, 505);

  // Subtle gold tooling lines between the 5 raised spine bands
  const bandPositions = [0.16, 0.33, 0.5, 0.67, 0.84];
  bandPositions.forEach((p) => {
    const y = h * p;
    ctx.fillStyle = 'rgba(25, 8, 3, 0.5)';
    ctx.fillRect(0, y - 24, w, 48);
    ctx.fillStyle = 'rgba(186, 120, 90, 0.22)';
    ctx.fillRect(0, y - 10, w, 20);
    ctx.fillStyle = 'rgba(215, 172, 78, 0.35)';
    ctx.fillRect(24, y - 28, w - 48, 3);
    ctx.fillRect(24, y + 25, w - 48, 3);
  });

  const map = new THREE.CanvasTexture(diffuseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { map };
}

export function createPageEdgeTexture() {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(707);

  // Warm aged parchment page edges matching the golden-tan stacked paper in the reference photo
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#9c7f52');
  grad.addColorStop(0.5, '#cfb689');
  grad.addColorStop(1, '#a98c5d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stacked paper striations
  for (let x = 0; x < w; x += 2) {
    const shade = rand();
    ctx.fillStyle =
      shade > 0.5
        ? `rgba(246, 232, 202, ${0.15 + rand() * 0.25})`
        : `rgba(74, 52, 24, ${0.14 + rand() * 0.26})`;
    ctx.fillRect(x, 0, 1.4, h);
  }

  // Slight organic age foxing along edges
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 40;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(92, 63, 28, 0.16)');
    g.addColorStop(1, 'rgba(92, 63, 28, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
