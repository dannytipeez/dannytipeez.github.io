import * as THREE from 'three';

const PAGE_W = 1024;
const PAGE_H = 1400;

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

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, currY);
      line = words[i] + ' ';
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, currY);
    currY += lineHeight;
  }
  return currY;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawParchmentBackground(ctx, isLeftPage, seed = 1) {
  const rand = mulberry32(seed * 97 + 13);

  const bg = ctx.createRadialGradient(
    PAGE_W * 0.5,
    PAGE_H * 0.45,
    80,
    PAGE_W * 0.5,
    PAGE_H * 0.5,
    PAGE_H * 0.72
  );
  bg.addColorStop(0, '#f7f0df');
  bg.addColorStop(0.65, '#efe4cb');
  bg.addColorStop(1, '#decba6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  for (let i = 0; i < 6000; i++) {
    const x = rand() * PAGE_W;
    const y = rand() * PAGE_H;
    const a = 0.02 + rand() * 0.032;
    ctx.fillStyle = rand() > 0.5 ? `rgba(145, 112, 68, ${a})` : `rgba(255, 252, 244, ${a})`;
    ctx.fillRect(x, y, 1.5 + rand() * 2, 1.5);
  }

  for (let i = 0; i < 20; i++) {
    const x = rand() * PAGE_W;
    const y = rand() * PAGE_H;
    const r = 40 + rand() * 140;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(168, 134, 84, ${0.03 + rand() * 0.04})`);
    g.addColorStop(1, 'rgba(168, 134, 84, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spine gutter shadow
  const gutterGrad = isLeftPage
    ? ctx.createLinearGradient(PAGE_W - 120, 0, PAGE_W, 0)
    : ctx.createLinearGradient(0, 0, 120, 0);

  if (isLeftPage) {
    gutterGrad.addColorStop(0, 'rgba(54, 34, 16, 0)');
    gutterGrad.addColorStop(0.65, 'rgba(54, 34, 16, 0.07)');
    gutterGrad.addColorStop(1, 'rgba(34, 18, 6, 0.28)');
    ctx.fillStyle = gutterGrad;
    ctx.fillRect(PAGE_W - 120, 0, 120, PAGE_H);
  } else {
    gutterGrad.addColorStop(0, 'rgba(34, 18, 6, 0.28)');
    gutterGrad.addColorStop(0.35, 'rgba(54, 34, 16, 0.07)');
    gutterGrad.addColorStop(1, 'rgba(54, 34, 16, 0)');
    ctx.fillStyle = gutterGrad;
    ctx.fillRect(0, 0, 120, PAGE_H);
  }

  // Double hairline border
  const mx = 68;
  const my = 70;
  ctx.strokeStyle = 'rgba(122, 86, 44, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(mx, my, PAGE_W - mx * 2, PAGE_H - my * 2);
  ctx.strokeStyle = 'rgba(122, 86, 44, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + 8, my + 8, PAGE_W - (mx + 8) * 2, PAGE_H - (my + 8) * 2);
}

function drawRunningHeaderFooter(ctx, runningTitle, pageNumber, isLeftPage) {
  ctx.save();
  ctx.font = '600 17px "Cinzel", Georgia, serif';
  ctx.fillStyle = '#7c5d3a';
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'center';
  ctx.fillText(runningTitle.toUpperCase(), PAGE_W / 2, 108);

  ctx.strokeStyle = 'rgba(138, 98, 52, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(110, 128);
  ctx.lineTo(PAGE_W - 110, 128);
  ctx.stroke();

  if (pageNumber) {
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#6f5130';
    ctx.textAlign = isLeftPage ? 'left' : 'right';
    ctx.fillText(`— ${pageNumber} —`, isLeftPage ? 108 : PAGE_W - 108, PAGE_H - 102);
  }
  ctx.restore();
}

function drawMarbledEndpaper(ctx, seed = 10) {
  const rand = mulberry32(seed * 313);
  ctx.fillStyle = '#2d1c16';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  const colors = ['#4e241a', '#7c3f26', '#b68942', '#3a2c29', '#1e1615', '#995c34'];
  for (let i = 0; i < 42; i++) {
    ctx.save();
    ctx.strokeStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.24 + rand() * 0.22;
    ctx.lineWidth = 14 + rand() * 44;
    ctx.beginPath();
    let y = rand() * PAGE_H;
    ctx.moveTo(-40, y);
    for (let x = 0; x <= PAGE_W + 60; x += 120) {
      const cy = y + Math.sin(x * 0.008 + i) * (50 + rand() * 70);
      ctx.quadraticCurveTo(x - 60, cy, x, y + (rand() - 0.5) * 40);
    }
    ctx.stroke();
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(PAGE_W / 2, PAGE_H / 2, PAGE_W * 0.2, PAGE_W / 2, PAGE_H / 2, PAGE_H * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(14, 6, 4, 0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
}

function makeCanvasPage(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  const hotspots = [];
  drawFn(ctx, hotspots);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  return { texture, hotspots, canvas };
}

function addHotspot(hotspots, { id, type, label, x, y, w, h, payload }) {
  hotspots.push({
    id,
    type,
    label,
    rect: {
      x: x / PAGE_W,
      y: y / PAGE_H,
      w: w / PAGE_W,
      h: h / PAGE_H,
    },
    payload,
  });
}

export function createInsideFrontCover(data) {
  return makeCanvasPage((ctx) => {
    drawMarbledEndpaper(ctx, 11);

    const px = 156;
    const py = 240;
    const pw = PAGE_W - 312;
    const ph = PAGE_H - 480;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#f3e7ce';
    drawRoundedRect(ctx, px, py, pw, ph, 10);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#8b6334';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 22, py + 22, pw - 44, ph - 44);
    ctx.strokeStyle = 'rgba(139, 99, 52, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(px + 32, py + 32, pw - 64, ph - 64);

    const cx = PAGE_W / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7d592e';
    ctx.font = '600 22px "Cinzel", Georgia, serif';
    ctx.fillText('E X   L I B R I S', cx, py + 106);

    // Monogram Crest
    ctx.strokeStyle = '#9c6e2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, py + 280, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, py + 280, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3b1e12';
    ctx.font = '700 62px "Cinzel Decorative", Georgia, serif';
    ctx.fillText(data.owner.monogram, cx, py + 302);

    ctx.fillStyle = '#2d1810';
    ctx.font = '700 40px "Cinzel", Georgia, serif';
    ctx.fillText(data.owner.name, cx, py + 458);

    ctx.fillStyle = '#6c492a';
    ctx.font = 'italic 26px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.owner.tagline, cx, py + 506);

    ctx.strokeStyle = 'rgba(139, 99, 52, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 120, py + 564);
    ctx.lineTo(cx + 120, py + 564);
    ctx.stroke();

    ctx.fillStyle = '#5a3d24';
    ctx.font = 'italic 25px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.owner.footerTagline, cx, py + 628);

    ctx.fillStyle = '#7c5d3a';
    ctx.font = '500 18px "Cinzel", Georgia, serif';
    ctx.fillText('BSc. MATHEMATICS & COMPUTER SCIENCE', cx, py + 690);
    ctx.fillText('JKUAT • EDITION MMXXVI', cx, py + 724);

    ctx.fillStyle = 'rgba(108, 73, 42, 0.72)';
    ctx.font = 'italic 22px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Scroll, click, or drag pages to explore', cx, py + ph - 62);
  });
}

export function createInsideBackCover(data) {
  return makeCanvasPage((ctx) => {
    drawMarbledEndpaper(ctx, 29);
    const cx = PAGE_W / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 198, 128, 0.72)';
    ctx.font = '600 24px "Cinzel", Georgia, serif';
    ctx.fillText('✦   F I N I S   ✦', cx, PAGE_H / 2 - 34);
    ctx.font = 'italic 28px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = 'rgba(232, 198, 128, 0.58)';
    ctx.fillText(data.owner.footerTagline, cx, PAGE_H / 2 + 18);
    ctx.font = '500 19px "Cinzel", Georgia, serif';
    ctx.fillStyle = 'rgba(232, 198, 128, 0.44)';
    ctx.fillText(data.owner.name.toUpperCase(), cx, PAGE_H / 2 + 68);
  });
}

/**
 * 6 Double-Sided Sheets = 12 Portfolio Pages:
 * Sheet 0: Page 01 (Table of Contents)   | Page 02 (01. Hero Section)
 * Sheet 1: Page 03 (02. About Me)        | Page 04 (03. What I Do)
 * Sheet 2: Page 05 (04. Tech & Tools)    | Page 06 (05. Selected Projects I)
 * Sheet 3: Page 07 (05. Projects II)     | Page 08 (06. Beyond Technology)
 * Sheet 4: Page 09 (07. My Philosophy)   | Page 10 (08. Currently Exploring)
 * Sheet 5: Page 11 (09. Let's Connect)   | Page 12 (Colophon & Footer)
 */
export function buildPortfolioSheets(data) {
  // PAGE 01 — Table of Contents (Navigation Menu)
  const page01_TOC = makeCanvasPage((ctx, hotspots) => {
    drawParchmentBackground(ctx, false, 1);
    drawRunningHeaderFooter(ctx, 'Welcome to My World', '01', false);

    const cx = PAGE_W / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('N A V I G A T I O N   M E N U', cx, 188);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 54px "Cinzel Decorative", Georgia, serif';
    ctx.fillText('Table of Contents', cx, 254);

    ctx.strokeStyle = '#9c6e2c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 180, 290);
    ctx.lineTo(cx + 180, 290);
    ctx.stroke();

    ctx.fillStyle = '#9c6e2c';
    ctx.beginPath();
    ctx.moveTo(cx, 281);
    ctx.lineTo(cx + 10, 290);
    ctx.lineTo(cx, 299);
    ctx.lineTo(cx - 10, 290);
    ctx.closePath();
    ctx.fill();

    let y = 336;
    const rowH = 98;
    data.toc.forEach((item, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(139, 94, 48, 0.065)' : 'rgba(139, 94, 48, 0.02)';
      drawRoundedRect(ctx, 108, y, PAGE_W - 216, 84, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 94, 48, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#8b4628';
      ctx.font = '700 24px "Cinzel", Georgia, serif';
      ctx.fillText(item.num, 152, y + 48);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#2b1810';
      ctx.font = '700 26px "Cinzel", Georgia, serif';
      ctx.fillText(item.title, 196, y + 36);

      ctx.fillStyle = '#6c4f33';
      ctx.font = 'italic 22px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(item.subtitle, 196, y + 66);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#8b4628';
      ctx.font = '700 23px "Cinzel", Georgia, serif';
      ctx.fillText(`p. ${item.pageNum}`, PAGE_W - 134, y + 48);

      addHotspot(hotspots, {
        id: `toc-${idx}`,
        type: 'gotoSpread',
        label: `Jump to ${item.title}`,
        x: 108,
        y,
        w: PAGE_W - 216,
        h: 84,
        payload: { spread: item.targetSpread },
      });

      y += rowH;
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7a5a38';
    ctx.font = 'italic 22px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Click any chapter to jump directly, or scroll / drag the page →', cx, PAGE_H - 144);
  });

  // PAGE 02 — 01. Hero Section
  const page02_Hero = makeCanvasPage((ctx, hotspots) => {
    drawParchmentBackground(ctx, true, 2);
    drawRunningHeaderFooter(ctx, '01 • Introduction', '02', true);

    const lx = 114;
    const maxW = PAGE_W - 228;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('01. HERO SECTION', lx, 192);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 42px "Cinzel", Georgia, serif';
    let y = wrapText(ctx, data.owner.name, lx, 248, maxW, 50);

    ctx.fillStyle = '#8b4628';
    ctx.font = 'italic 600 26px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.owner.tagline, lx, y + 6);

    // Headline pull-banner
    y += 42;
    ctx.fillStyle = 'rgba(139, 70, 40, 0.09)';
    drawRoundedRect(ctx, lx, y, maxW, 134, 8);
    ctx.fill();
    ctx.fillStyle = '#8b4628';
    ctx.fillRect(lx, y + 12, 6, 110);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 32px "Cormorant Garamond", Georgia, serif';
    wrapText(ctx, data.hero.headline, lx + 28, y + 48, maxW - 44, 42);

    y += 174;
    ctx.fillStyle = '#332014';
    ctx.font = '400 26px "Cormorant Garamond", Georgia, serif';
    data.hero.paragraphs.forEach((p) => {
      y = wrapText(ctx, p, lx, y, maxW, 37) + 22;
    });

    // Currently box
    y += 10;
    ctx.fillStyle = 'rgba(139, 94, 48, 0.1)';
    drawRoundedRect(ctx, lx, y, maxW, 108, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(139, 94, 48, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#8b4628';
    ctx.font = '700 18px "Cinzel", Georgia, serif';
    ctx.fillText('CURRENTLY', lx + 24, y + 36);

    ctx.fillStyle = '#2b1810';
    ctx.font = 'italic 600 25px "Cormorant Garamond", Georgia, serif';
    wrapText(ctx, data.hero.currently, lx + 24, y + 70, maxW - 48, 32);

    // Interactive CTA Buttons: [Explore My Work] [Let's Connect]
    const btnY = PAGE_H - 224;
    const btnW = (maxW - 24) / 2;
    const btnH = 66;

    // Button 1: Explore My Work
    ctx.fillStyle = '#7d3720';
    drawRoundedRect(ctx, lx, btnY, btnW, btnH, 33);
    ctx.fill();
    ctx.strokeStyle = '#d9a74a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = '700 19px "Cinzel", Georgia, serif';
    ctx.fillText('EXPLORE MY WORK →', lx + btnW / 2, btnY + 40);

    addHotspot(hotspots, {
      id: 'hero-explore',
      type: 'gotoSpread',
      label: 'Explore Selected Projects',
      x: lx,
      y: btnY,
      w: btnW,
      h: btnH,
      payload: { spread: 4 },
    });

    // Button 2: Let's Connect
    const btn2X = lx + btnW + 24;
    ctx.fillStyle = 'rgba(139, 70, 40, 0.12)';
    drawRoundedRect(ctx, btn2X, btnY, btnW, btnH, 33);
    ctx.fill();
    ctx.strokeStyle = '#8b4628';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 19px "Cinzel", Georgia, serif';
    ctx.fillText("LET'S CONNECT ✉", btn2X + btnW / 2, btnY + 40);

    addHotspot(hotspots, {
      id: 'hero-connect',
      type: 'gotoSpread',
      label: "Jump to Let's Connect",
      x: btn2X,
      y: btnY,
      w: btnW,
      h: btnH,
      payload: { spread: 6 },
    });
  });

  // PAGE 03 — 02. About Me
  const page03_About = makeCanvasPage((ctx) => {
    drawParchmentBackground(ctx, false, 3);
    drawRunningHeaderFooter(ctx, '02 • About Me', '03', false);

    const lx = 114;
    const maxW = PAGE_W - 228;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('02. ABOUT ME', lx, 192);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 40px "Cinzel", Georgia, serif';
    let y = wrapText(ctx, data.about.headline, lx, 248, maxW, 50);

    ctx.strokeStyle = 'rgba(139, 94, 48, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(lx, y + 10);
    ctx.lineTo(lx + 180, y + 10);
    ctx.stroke();

    y += 44;
    ctx.fillStyle = '#332014';
    ctx.font = '400 24px "Cormorant Garamond", Georgia, serif';
    data.about.paragraphs.forEach((p) => {
      y = wrapText(ctx, p, lx, y, maxW, 34) + 18;
    });

    // Closing signature highlight
    const boxY = Math.min(y + 10, PAGE_H - 252);
    ctx.fillStyle = 'rgba(139, 70, 40, 0.1)';
    drawRoundedRect(ctx, lx, boxY, maxW, 108, 8);
    ctx.fill();
    ctx.fillStyle = '#8b4628';
    ctx.fillRect(lx, boxY + 12, 6, 84);

    ctx.fillStyle = '#2b1810';
    ctx.font = 'italic 600 26px "Cormorant Garamond", Georgia, serif';
    wrapText(ctx, data.about.closing, lx + 26, boxY + 42, maxW - 44, 36);
  });

  // PAGE 04 — 03. What I Do
  const page04_WhatIDo = makeCanvasPage((ctx) => {
    drawParchmentBackground(ctx, true, 4);
    drawRunningHeaderFooter(ctx, '03 • What I Do', '04', true);

    const lx = 114;
    const maxW = PAGE_W - 228;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('03. WHAT I DO', lx, 192);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 40px "Cinzel", Georgia, serif';
    let y = wrapText(ctx, data.whatIDo.headline, lx, 248, maxW, 48);

    y += 22;
    data.whatIDo.pillars.forEach((pillar, i) => {
      const cardH = 166;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 94, 48, 0.075)' : 'rgba(139, 94, 48, 0.03)';
      drawRoundedRect(ctx, lx, y, maxW, cardH, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 94, 48, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#8b4628';
      ctx.font = '700 23px "Cinzel", Georgia, serif';
      ctx.fillText(`0${i + 1}.  ${pillar.title}`, lx + 24, y + 38);

      ctx.fillStyle = '#332014';
      ctx.font = '400 23px "Cormorant Garamond", Georgia, serif';
      wrapText(ctx, pillar.desc, lx + 24, y + 74, maxW - 48, 31);

      y += cardH + 18;
    });
  });

  // PAGE 05 — 04. Technology & Tools
  const page05_Toolkit = makeCanvasPage((ctx) => {
    drawParchmentBackground(ctx, false, 5);
    drawRunningHeaderFooter(ctx, '04 • Technology & Tools', '05', false);

    const lx = 114;
    const maxW = PAGE_W - 228;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('04. TECHNOLOGY & TOOLS', lx, 192);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 42px "Cinzel", Georgia, serif';
    ctx.fillText(data.toolkit.headline, lx, 248);

    let y = 304;
    data.toolkit.categories.forEach((cat) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8b4628';
      ctx.font = '700 21px "Cinzel", Georgia, serif';
      ctx.fillText(cat.name.toUpperCase(), lx, y);

      ctx.strokeStyle = 'rgba(139, 94, 48, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, y + 10);
      ctx.lineTo(lx + maxW, y + 10);
      ctx.stroke();

      let tx = lx;
      let ty = y + 26;
      ctx.font = '600 20px "Cormorant Garamond", Georgia, serif';
      cat.items.forEach((tool) => {
        const tw = ctx.measureText(tool).width + 32;
        if (tx + tw > lx + maxW) {
          tx = lx;
          ty += 44;
        }
        ctx.fillStyle = 'rgba(139, 94, 48, 0.11)';
        drawRoundedRect(ctx, tx, ty, tw, 34, 17);
        ctx.fill();
        ctx.strokeStyle = 'rgba(139, 94, 48, 0.34)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#2f1c11';
        ctx.textAlign = 'center';
        ctx.fillText(tool, tx + tw / 2, ty + 23);
        tx += tw + 10;
      });

      y = ty + 76;
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#6c4f33';
    ctx.font = 'italic 23px "Cormorant Garamond", Georgia, serif';
    wrapText(ctx, data.toolkit.note, lx, PAGE_H - 178, maxW, 32);
  });

  // Helper for Selected Projects pages (06 & 07)
  const drawProjectsPage = (ctx, hotspots, projectsSlice, pageNum, isLeft, headerSub) => {
    drawParchmentBackground(ctx, isLeft, Number(pageNum));
    drawRunningHeaderFooter(ctx, '05 • Selected Projects', pageNum, isLeft);

    const lx = 112;
    const maxW = PAGE_W - 224;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText(headerSub, lx, 190);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 38px "Cinzel", Georgia, serif';
    ctx.fillText(isLeft ? 'Ideas Are Interesting.' : 'Building Them Is Better.', lx, 240);

    let y = 278;
    projectsSlice.forEach((proj) => {
      const cardH = 466;
      ctx.fillStyle = 'rgba(255, 251, 242, 0.6)';
      drawRoundedRect(ctx, lx, y, maxW, cardH, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 94, 48, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Banner
      ctx.save();
      drawRoundedRect(ctx, lx + 14, y + 14, maxW - 28, 128, 8);
      ctx.clip();
      const g = ctx.createLinearGradient(lx, y, lx + maxW, y + 140);
      g.addColorStop(0, proj.accent);
      g.addColorStop(1, '#1b1311');
      ctx.fillStyle = g;
      ctx.fillRect(lx + 14, y + 14, maxW - 28, 128);

      ctx.strokeStyle = 'rgba(255, 224, 155, 0.16)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(lx + maxW - 105, y + 78, 22 + i * 24, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255, 232, 178, 0.92)';
      ctx.font = '700 17px "Cinzel", Georgia, serif';
      ctx.fillText(`${proj.category.toUpperCase()}  •  ${proj.status.toUpperCase()}`, lx + 34, y + 52);

      ctx.fillStyle = '#fff8eb';
      ctx.font = '700 34px "Cinzel", Georgia, serif';
      ctx.fillText(proj.title, lx + 34, y + 102);
      ctx.restore();

      // Summary
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2f1c11';
      ctx.font = '400 24px "Cormorant Garamond", Georgia, serif';
      let cy = wrapText(ctx, proj.summary, lx + 24, y + 178, maxW - 48, 31);

      // Focus areas
      ctx.fillStyle = '#6c492a';
      ctx.font = 'italic 22px "Cormorant Garamond", Georgia, serif';
      wrapText(ctx, `Focus: ${proj.focus}`, lx + 24, cy + 8, maxW - 48, 29);

      // Tech pills
      let px = lx + 24;
      let py = y + 356;
      ctx.font = '600 16px "Inter", sans-serif';
      proj.tech.slice(0, 5).forEach((t) => {
        const tw = ctx.measureText(t).width + 22;
        if (px + tw > lx + maxW - 24) return;
        ctx.fillStyle = 'rgba(139, 94, 48, 0.14)';
        drawRoundedRect(ctx, px, py, tw, 28, 14);
        ctx.fill();
        ctx.fillStyle = '#5c3c22';
        ctx.textAlign = 'center';
        ctx.fillText(t, px + tw / 2, py + 19);
        px += tw + 8;
      });

      // Bottom status & CTA
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8b4628';
      ctx.font = '700 16px "Cinzel", Georgia, serif';
      ctx.fillText(`STATUS: ${proj.status.toUpperCase()}`, lx + 24, y + 432);

      const btnW = 204;
      const btnH = 40;
      const btnX = lx + maxW - btnW - 20;
      const btnY = y + 406;
      ctx.fillStyle = '#7d3720';
      drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 20);
      ctx.fill();
      ctx.fillStyle = '#fcecd0';
      ctx.textAlign = 'center';
      ctx.font = '600 16px "Cinzel", Georgia, serif';
      ctx.fillText('INSPECT DETAILS →', btnX + btnW / 2, btnY + 26);

      addHotspot(hotspots, {
        id: `project-${proj.id}`,
        type: 'openProject',
        label: `Inspect ${proj.title}`,
        x: lx,
        y,
        w: maxW,
        h: cardH,
        payload: proj,
      });

      y += cardH + 28;
    });
  };

  const page06_Projects1 = makeCanvasPage((ctx, hotspots) => {
    drawProjectsPage(ctx, hotspots, data.projects.slice(0, 2), '06', true, '05. SELECTED PROJECTS');
  });

  const page07_Projects2 = makeCanvasPage((ctx, hotspots) => {
    drawProjectsPage(ctx, hotspots, data.projects.slice(2, 4), '07', false, '05. SELECTED PROJECTS (CONT.)');
  });

  // PAGE 08 — 06. Beyond Technology
  const page08_Beyond = makeCanvasPage((ctx) => {
    drawParchmentBackground(ctx, true, 8);
    drawRunningHeaderFooter(ctx, '06 • Beyond Technology', '08', true);

    const lx = 114;
    const maxW = PAGE_W - 228;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('06. BEYOND TECHNOLOGY', lx, 190);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 38px "Cinzel", Georgia, serif';
    let y = wrapText(ctx, data.beyondTech.headline, lx, 242, maxW, 46);

    ctx.fillStyle = '#4a301e';
    ctx.font = 'italic 24px "Cormorant Garamond", Georgia, serif';
    y = wrapText(ctx, data.beyondTech.intro, lx, y + 10, maxW, 32) + 20;

    data.beyondTech.areas.forEach((area, i) => {
      const h = 128;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 94, 48, 0.07)' : 'rgba(139, 94, 48, 0.025)';
      drawRoundedRect(ctx, lx, y, maxW, h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 94, 48, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#8b4628';
      ctx.font = '700 22px "Cinzel", Georgia, serif';
      ctx.fillText(`✦  ${area.title}`, lx + 20, y + 34);

      ctx.fillStyle = '#332014';
      ctx.font = '400 23px "Cormorant Garamond", Georgia, serif';
      wrapText(ctx, area.desc, lx + 20, y + 66, maxW - 40, 30);

      y += h + 14;
    });

    ctx.fillStyle = '#5a3d24';
    ctx.font = 'italic 600 22px "Cormorant Garamond", Georgia, serif';
    wrapText(ctx, data.beyondTech.closing, lx, PAGE_H - 186, maxW, 30);
  });

  // PAGE 09 — 07. My Thoughts about Life (Dark Bento Blog Preview inside the Book)
  const page09_Blog = makeCanvasPage((ctx, hotspots) => {
    // Rich dark obsidian bento portal nested right on Page 09 of the antique book!
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Subtle spine gutter shadow on left edge
    const g = ctx.createLinearGradient(0, 0, 90, 0);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 90, PAGE_H);

    // Hairline subtle frame
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(56, 56, PAGE_W - 112, PAGE_H - 112);

    const lx = 88;
    const maxW = PAGE_W - 176;

    // Top Header matching the dark bento blog
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e6c67c';
    ctx.font = '600 17px "Cinzel", Georgia, serif';
    ctx.fillText('07 • BLOG & JOURNAL', lx, 118);

    ctx.fillStyle = '#f4f4f6';
    ctx.font = '700 42px "Inter", sans-serif';
    ctx.fillText(data.blog.sectionTitle, lx, 174);

    ctx.fillStyle = '#8b8b96';
    ctx.font = '400 22px "Inter", sans-serif';
    ctx.fillText(data.blog.tagline, lx, 214);

    const posts = data.blog.posts;
    const drawDotGrid = (x, y, w, h) => {
      ctx.fillStyle = '#0c0c10';
      drawRoundedRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.11)';
      for (let gx = x + 18; gx < x + w - 10; gx += 24) {
        for (let gy = y + 18; gy < y + h - 10; gy += 24) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }
    };

    // Asymmetric 4-Card Bento Preview (Top 2x grid + Bottom full-width code card)
    const gap = 20;
    const col1W = Math.floor(maxW * 0.46);
    const col2W = maxW - col1W - gap;
    const topY = 250;
    const tallH = 610;
    const halfH = (tallH - gap) / 2;

    // CARD 1 (Left Tall: My Philosophy with Isometric Cubes)
    if (posts[0]) {
      ctx.fillStyle = '#131317';
      drawRoundedRect(ctx, lx, topY, col1W, tallH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      drawDotGrid(lx + 14, topY + 14, col1W - 28, 340);

      // Mini isometric layers
      [110, 200, 290].forEach((ly, i) => {
        const cx = lx + col1W / 2;
        const cy = topY + ly;
        ctx.strokeStyle = i === 0 ? posts[0].color : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 34);
        ctx.lineTo(cx + 88, cy);
        ctx.lineTo(cx, cy + 34);
        ctx.lineTo(cx - 88, cy);
        ctx.closePath();
        ctx.stroke();
      });

      ctx.textAlign = 'left';
      ctx.fillStyle = posts[0].color;
      ctx.beginPath();
      ctx.arc(lx + 28, topY + 392, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 18px "Inter", sans-serif';
      ctx.fillText(`${posts[0].category} · ${posts[0].readTime}`, lx + 44, topY + 398);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px "Inter", sans-serif';
      let ty = wrapText(ctx, posts[0].title, lx + 22, topY + 442, col1W - 44, 34);

      ctx.fillStyle = '#8b8b96';
      ctx.font = '400 20px "Inter", sans-serif';
      wrapText(ctx, posts[0].excerpt, lx + 22, ty + 8, col1W - 44, 27);

      addHotspot(hotspots, {
        id: `blog-post-${posts[0].id}`,
        type: 'openBlog',
        label: `Read "${posts[0].title}"`,
        x: lx,
        y: topY,
        w: col1W,
        h: tallH,
        payload: { postId: posts[0].id },
      });
    }

    // CARD 2 (Top Right: Curve Graph)
    const rX = lx + col1W + gap;
    if (posts[1]) {
      ctx.fillStyle = '#131317';
      drawRoundedRect(ctx, rX, topY, col2W, halfH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      drawDotGrid(rX + 14, topY + 14, col2W - 28, 134);
      // Mini curve
      ctx.strokeStyle = posts[1].color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(rX + 34, topY + 124);
      ctx.bezierCurveTo(rX + 140, topY + 120, rX + 165, topY + 42, rX + col2W - 42, topY + 46);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = posts[1].color;
      ctx.beginPath();
      ctx.arc(rX + 28, topY + 182, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 17px "Inter", sans-serif';
      ctx.fillText(`${posts[1].category} · ${posts[1].readTime}`, rX + 42, topY + 188);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Inter", sans-serif';
      wrapText(ctx, posts[1].title, rX + 22, topY + 226, col2W - 44, 30);

      addHotspot(hotspots, {
        id: `blog-post-${posts[1].id}`,
        type: 'openBlog',
        label: `Read "${posts[1].title}"`,
        x: rX,
        y: topY,
        w: col2W,
        h: halfH,
        payload: { postId: posts[1].id },
      });
    }

    // CARD 3 (Mid Right: Vector Bezier)
    const midY = topY + halfH + gap;
    if (posts[2]) {
      ctx.fillStyle = '#131317';
      drawRoundedRect(ctx, rX, midY, col2W, halfH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      drawDotGrid(rX + 14, midY + 14, col2W - 28, 134);
      ctx.strokeStyle = 'rgba(255,255,255,0.26)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(rX + 110, midY + 34, col2W - 220, 92);
      ctx.strokeStyle = posts[2].color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(rX + 128, midY + 112);
      ctx.bezierCurveTo(rX + 165, midY + 42, rX + col2W - 165, midY + 118, rX + col2W - 128, midY + 46);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = posts[2].color;
      ctx.beginPath();
      ctx.arc(rX + 28, midY + 182, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 17px "Inter", sans-serif';
      ctx.fillText(`${posts[2].category} · ${posts[2].readTime}`, rX + 42, midY + 188);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Inter", sans-serif';
      wrapText(ctx, posts[2].title, rX + 22, midY + 226, col2W - 44, 30);

      addHotspot(hotspots, {
        id: `blog-post-${posts[2].id}`,
        type: 'openBlog',
        label: `Read "${posts[2].title}"`,
        x: rX,
        y: midY,
        w: col2W,
        h: halfH,
        payload: { postId: posts[2].id },
      });
    }

    // CARD 4 (Bottom Wide: Text Left + Syntax-Highlighted Code Window Right)
    const botY = topY + tallH + gap;
    const botH = 266;
    if (posts[3]) {
      ctx.fillStyle = '#131317';
      drawRoundedRect(ctx, lx, botY, maxW, botH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = posts[3].color;
      ctx.beginPath();
      ctx.arc(lx + 28, botY + 52, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 17px "Inter", sans-serif';
      ctx.fillText(`${posts[3].category} · ${posts[3].readTime}`, lx + 42, botY + 58);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px "Inter", sans-serif';
      let ty = wrapText(ctx, posts[3].title, lx + 24, botY + 100, col1W - 24, 32);

      ctx.fillStyle = '#8b8b96';
      ctx.font = '400 19px "Inter", sans-serif';
      wrapText(ctx, posts[3].excerpt, lx + 24, ty + 8, col1W - 24, 26);

      // Right-hand mini code window
      const cwX = lx + col1W + 18;
      const cwW = maxW - col1W - 34;
      drawDotGrid(cwX, botY + 16, cwW, botH - 32);
      ctx.fillStyle = '#111116';
      drawRoundedRect(ctx, cwX + 14, botY + 30, cwW - 28, botH - 60, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.stroke();

      ctx.fillStyle = '#8b8b96';
      ctx.font = '500 15px monospace';
      ctx.fillText('○ ○ ○   scorer.py', cwX + 28, botY + 58);

      const snippetLines = [
        ['1  ', 'def ', 'score_statement(txns):'],
        ['2  ', '  if not ', 'txns: return 0'],
        ['3  ', '  inflow = ', 'sum(txns)'],
        ['4  ', '  return ', '{"confidence": "high"}'],
      ];
      snippetLines.forEach(([ln, kw, rest], i) => {
        const sy = botY + 96 + i * 32;
        ctx.fillStyle = '#52525b';
        ctx.fillText(ln, cwX + 28, sy);
        ctx.fillStyle = '#c084fc';
        ctx.fillText(kw, cwX + 60, sy);
        ctx.fillStyle = i === 3 ? '#34d399' : '#d4d4d8';
        ctx.fillText(rest, cwX + 60 + ctx.measureText(kw).width, sy);
      });

      addHotspot(hotspots, {
        id: `blog-post-${posts[3].id}`,
        type: 'openBlog',
        label: `Read "${posts[3].title}"`,
        x: lx,
        y: botY,
        w: maxW,
        h: botH,
        payload: { postId: posts[3].id },
      });
    }

    // Bottom Interactive CTA
    const ctaY = botY + botH + 28;
    ctx.fillStyle = '#1d1d24';
    drawRoundedRect(ctx, lx, ctaY, maxW, 64, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 198, 124, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f4f6';
    ctx.font = '600 20px "Inter", sans-serif';
    ctx.fillText('Click or scroll to open full Blog & Post Editor →', PAGE_W / 2, ctaY + 39);

    ctx.fillStyle = '#71717a';
    ctx.font = '600 18px "Cinzel", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('— 09 —', PAGE_W - 92, PAGE_H - 86);

    addHotspot(hotspots, {
      id: 'blog-enter-all',
      type: 'openBlog',
      label: 'Open My Thoughts about Life Blog',
      x: lx,
      y: 96,
      w: maxW,
      h: PAGE_H - 190,
      payload: { postId: null },
    });
  });

  // PAGE 10 — 08. Currently Exploring
  const page10_Exploring = makeCanvasPage((ctx) => {
    drawParchmentBackground(ctx, true, 10);
    drawRunningHeaderFooter(ctx, '08 • Currently Exploring', '10', true);

    const lx = 114;
    const maxW = PAGE_W - 228;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('08. CURRENTLY EXPLORING', lx, 196);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 40px "Cinzel", Georgia, serif';
    let y = wrapText(ctx, data.exploring.headline, lx, 254, maxW, 50);

    y += 34;
    data.exploring.items.forEach((item, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(139, 94, 48, 0.08)' : 'rgba(139, 94, 48, 0.03)';
      drawRoundedRect(ctx, lx, y, maxW, 88, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 94, 48, 0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#8b4628';
      ctx.font = '700 22px "Cinzel", Georgia, serif';
      ctx.fillText(`0${idx + 1}`, lx + 24, y + 52);

      ctx.fillStyle = '#2b1810';
      ctx.font = '600 26px "Cormorant Garamond", Georgia, serif';
      wrapText(ctx, item, lx + 78, y + 51, maxW - 102, 32);

      y += 106;
    });

    ctx.fillStyle = '#6c4f33';
    ctx.font = 'italic 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.exploring.note, lx, PAGE_H - 156);
  });

  // PAGE 11 — 09. Let's Connect
  const page11_Connect = makeCanvasPage((ctx, hotspots) => {
    drawParchmentBackground(ctx, false, 11);
    drawRunningHeaderFooter(ctx, "09 • Let's Connect", '11', false);

    const lx = 114;
    const maxW = PAGE_W - 228;
    const cx = PAGE_W / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b4628';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText("09. LET'S CONNECT", lx, 194);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 40px "Cinzel", Georgia, serif';
    let y = wrapText(ctx, data.connect.headline, lx, 248, maxW, 50);

    ctx.fillStyle = '#3a2416';
    ctx.font = '400 26px "Cormorant Garamond", Georgia, serif';
    y = wrapText(ctx, data.connect.intro, lx, y + 18, maxW, 36) + 28;

    const links = [
      { label: 'EMAIL', value: data.owner.email, action: 'copyEmail' },
      { label: 'PORTFOLIO', value: data.owner.portfolioUrl, action: 'openLink', url: data.owner.portfolioUrl },
      { label: 'GITHUB', value: 'github.com/dannytipeez', action: 'openLink', url: data.owner.githubUrl },
      { label: 'LINKEDIN', value: 'Connect on LinkedIn', action: 'openLink', url: data.owner.linkedinUrl },
    ];

    links.forEach((item, idx) => {
      ctx.fillStyle = 'rgba(139, 94, 48, 0.08)';
      drawRoundedRect(ctx, lx, y, maxW, 92, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 94, 48, 0.3)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#8b4628';
      ctx.font = '700 17px "Cinzel", Georgia, serif';
      ctx.fillText(item.label, lx + 24, y + 34);

      ctx.fillStyle = '#2b1810';
      ctx.font = '600 26px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(item.value, lx + 24, y + 70);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#8b4628';
      ctx.font = '600 18px "Cinzel", Georgia, serif';
      ctx.fillText(item.action === 'copyEmail' ? 'COPY ↗' : 'VISIT ↗', lx + maxW - 24, y + 54);

      addHotspot(hotspots, {
        id: `contact-${idx}`,
        type: item.action,
        label: item.label,
        x: lx,
        y,
        w: maxW,
        h: 92,
        payload: item,
      });

      y += 108;
    });

    const btnY = y + 16;
    ctx.fillStyle = '#7d3720';
    drawRoundedRect(ctx, lx, btnY, maxW, 74, 37);
    ctx.fill();
    ctx.strokeStyle = '#d9a74a';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = '700 22px "Cinzel", Georgia, serif';
    ctx.fillText('✉   SEND A MESSAGE', cx, btnY + 45);

    addHotspot(hotspots, {
      id: 'open-contact-modal',
      type: 'openContact',
      label: 'Send a Message',
      x: lx,
      y: btnY,
      w: maxW,
      h: 74,
      payload: {},
    });

    const backY = btnY + 110;
    ctx.fillStyle = '#7a5632';
    ctx.font = '600 19px "Cinzel", Georgia, serif';
    ctx.fillText('← RETURN TO TABLE OF CONTENTS', cx, backY);

    addHotspot(hotspots, {
      id: 'back-to-toc',
      type: 'gotoSpread',
      label: 'Back to Table of Contents',
      x: lx + 110,
      y: backY - 26,
      w: maxW - 220,
      h: 44,
      payload: { spread: 1 },
    });
  });

  // PAGE 12 — Colophon & Footer
  const page12_Colophon = makeCanvasPage((ctx, hotspots) => {
    drawParchmentBackground(ctx, true, 12);
    drawRunningHeaderFooter(ctx, 'Colophon', '12', true);

    const cx = PAGE_W / 2;
    ctx.textAlign = 'center';

    ctx.fillStyle = '#9c6e2c';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText('✦', cx, 320);

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 42px "Cinzel Decorative", Georgia, serif';
    ctx.fillText(data.owner.name, cx, 404);

    ctx.fillStyle = '#8b4628';
    ctx.font = 'italic 600 28px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.owner.tagline, cx, 462);

    ctx.fillStyle = '#3d2819';
    ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(data.owner.footerTagline, cx, 558);

    ctx.fillStyle = '#6c4f33';
    ctx.font = '500 20px "Cinzel", Georgia, serif';
    ctx.fillText(data.owner.copyright, cx, 614);

    const btnW = 470;
    const btnX = cx - btnW / 2;

    ctx.fillStyle = 'rgba(139, 94, 48, 0.12)';
    drawRoundedRect(ctx, btnX, 740, btnW, 74, 37);
    ctx.fill();
    ctx.strokeStyle = '#8b4628';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#2b1810';
    ctx.font = '700 21px "Cinzel", Georgia, serif';
    ctx.fillText('RETURN TO TABLE OF CONTENTS', cx, 785);

    addHotspot(hotspots, {
      id: 'colophon-toc',
      type: 'gotoSpread',
      label: 'Return to Table of Contents',
      x: btnX,
      y: 740,
      w: btnW,
      h: 74,
      payload: { spread: 1 },
    });

    ctx.fillStyle = '#7d3720';
    drawRoundedRect(ctx, btnX, 846, btnW, 74, 37);
    ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.font = '700 21px "Cinzel", Georgia, serif';
    ctx.fillText('CLOSE BOOK & RETURN TO SPACE', cx, 891);

    addHotspot(hotspots, {
      id: 'colophon-close',
      type: 'closeBook',
      label: 'Close Book',
      x: btnX,
      y: 846,
      w: btnW,
      h: 74,
      payload: {},
    });
  });

  return [
    { front: page01_TOC, back: page02_Hero },
    { front: page03_About, back: page04_WhatIDo },
    { front: page05_Toolkit, back: page06_Projects1 },
    { front: page07_Projects2, back: page08_Beyond },
    { front: page09_Blog, back: page10_Exploring },
    { front: page11_Connect, back: page12_Colophon },
  ];
}
