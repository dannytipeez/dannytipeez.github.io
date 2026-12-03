import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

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
  const pad = t * 0.34;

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

  ctx.save();
  ctx.transform(1, 0, -0.075, 1, x, y);
  drawH(pad, 0, w - pad * 2, segs[0]); // a
  drawV(w - t, pad, halfH - pad * 1.35, segs[1]); // b
  drawV(w - t, halfH + pad * 0.35, halfH - pad * 1.35, segs[2]); // c
  drawH(pad, h - t, w - pad * 2, segs[3]); // d
  drawV(0, halfH + pad * 0.35, halfH - pad * 1.35, segs[4]); // e
  drawV(0, pad, halfH - pad * 1.35, segs[5]); // f
  drawH(pad, halfH - t * 0.5, w - pad * 2, segs[6]); // g
  ctx.restore();
}

const DAYS_2 = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export class Watch3D {
  constructor() {
    this.root = new THREE.Group();
    this.modelPivot = new THREE.Group();
    this.root.add(this.modelPivot);

    this.buttonHitMeshes = [];
    this.loaded = false;
    this.disposed = false;

    // Watch functional state
    this.mode = 'clock'; // 'clock' | 'stopwatch'
    this.is24H = true;
    this.backlightOn = false;
    this.backlightTimer = 0;
    this.swRunning = false;
    this.swElapsedMs = 0;
    this.lastClockRender = 0;

    this._initLcdCanvas();
    this._drawLcd();
  }

  _initLcdCanvas() {
    this.lcdCanvas = document.createElement('canvas');
    this.lcdCanvas.width = 640;
    this.lcdCanvas.height = 320;
    this.lcdCtx = this.lcdCanvas.getContext('2d');

    this.lcdTexture = new THREE.CanvasTexture(this.lcdCanvas);
    this.lcdTexture.colorSpace = THREE.SRGBColorSpace;
    this.lcdTexture.anisotropy = 8;
  }

  load(onLoaded, onError) {
    const loader = new GLTFLoader();
    const base = import.meta.env.BASE_URL || './';
    const url = `${base}models/watch/digital_wrist_watch_4k.gltf`;

    loader.load(
      url,
      (gltf) => {
        if (this.disposed) return;

        const model = gltf.scene;

        // Enhance materials on the real GLTF model
        model.traverse((obj) => {
          if (!obj.isMesh) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const nextMats = mats.map((mat) => {
            if (!mat) return mat;
            // The GLTF glass material uses a JPEG (no alpha channel) with alphaMode: BLEND,
            // which renders opaque in Three.js unless converted to clear physical watch glass!
            if (mat.name === 'digital_wrist_watch_glass') {
              return new THREE.MeshPhysicalMaterial({
                color: '#f4f8ff',
                transparent: true,
                opacity: 0.14,
                roughness: 0.05,
                metalness: 0.05,
                reflectivity: 0.95,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                depthWrite: false,
                side: THREE.DoubleSide,
              });
            }
            mat.envMapIntensity = 1.35;
            mat.needsUpdate = true;
            return mat;
          });
          obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
        });

        // Place our live-ticking 7-segment LCD plane right inside the real watch's recessed cavity:
        // Static LCD backing is at y = 0.00494, black RISTO bezel aperture is at y = 0.00552 (width 0.01951 x height 0.00984).
        // Placing our live LCD at y = 0.00518 covers the baked time cleanly while sitting recessed behind the real 3D bezel & glass!
        const lcdGeo = new THREE.PlaneGeometry(0.0222, 0.0118);
        this.lcdMat = new THREE.MeshStandardMaterial({
          map: this.lcdTexture,
          emissive: new THREE.Color('#3dffea'),
          emissiveMap: this.lcdTexture,
          emissiveIntensity: 0,
          roughness: 0.65,
          metalness: 0.02,
        });
        const lcdMesh = new THREE.Mesh(lcdGeo, this.lcdMat);
        lcdMesh.position.set(0, 0.00518, 0);
        lcdMesh.rotation.x = -Math.PI / 2; // Faces +Y (outward through the watch dial)
        model.add(lcdMesh);

        // Attach invisible clickable hit spheres directly over the real GLTF side pushers
        const addButtonHit = (name, x, y, z) => {
          const hit = new THREE.Mesh(
            new THREE.SphereGeometry(0.0038, 12, 12),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
          );
          hit.position.set(x, y, z);
          hit.userData = { watchButton: name };
          model.add(hit);
          this.buttonHitMeshes.push(hit);
        };
        addButtonHit('light', -0.0186, 0.0018, -0.0055);
        addButtonHit('mode', -0.0186, 0.0018, 0.0055);
        addButtonHit('startStop', 0.0186, 0.0018, 0.0055);

        // Stand the watch upright facing +Z toward the camera (RISTO at top, WATER RESIST at bottom)
        // and scale from real-world meters (3.65cm case) to scene units (~2.85 units case width)
        model.rotation.x = Math.PI / 2;
        model.scale.setScalar(78);

        // Keep the watch dial centered at (0, 0, 0) so 360° drag-rotation pivots smoothly around the face
        this.modelPivot.add(model);
        this.loaded = true;
        this._drawLcd();
        onLoaded?.();
      },
      undefined,
      (err) => {
        console.error('Failed to load GLTF watch model:', err);
        onError?.(err);
      }
    );
  }

  getButtonHitMeshes() {
    return this.buttonHitMeshes;
  }

  pressButton(name) {
    if (name === 'light') {
      if (this.mode === 'stopwatch' && !this.swRunning && this.swElapsedMs > 0) {
        this.swElapsedMs = 0;
      } else {
        this.backlightOn = !this.backlightOn;
        this.backlightTimer = this.backlightOn ? 5.0 : 0;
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
    this._drawLcd();
  }

  _drawLcd() {
    const ctx = this.lcdCtx;
    const W = this.lcdCanvas.width;
    const H = this.lcdCanvas.height;

    // Authentic olive-green retro LCD background (matching the real watch texture),
    // switching to glowing cyan ElectroLuminescence when LIGHT is pressed!
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    if (this.backlightOn) {
      grad.addColorStop(0, '#5ffff2');
      grad.addColorStop(0.5, '#3ef2df');
      grad.addColorStop(1, '#24cbb9');
    } else {
      grad.addColorStop(0, '#9fa66d');
      grad.addColorStop(0.5, '#adb47a');
      grad.addColorStop(1, '#939a62');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle recessed top edge shadow inside the LCD window
    const topSh = ctx.createLinearGradient(0, 26, 0, 62);
    topSh.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    topSh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topSh;
    ctx.fillRect(0, 26, W, 36);

    const onColor = this.backlightOn ? '#06221e' : '#14170f';
    const offColor = this.backlightOn ? 'rgba(6, 34, 30, 0.08)' : 'rgba(20, 23, 15, 0.075)';

    const now = new Date();
    let topLeftTag = this.is24H ? '24H' : now.getHours() >= 12 ? 'PM' : 'AM';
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
      topLeftTag = 'ST';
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

    // Safe inner aperture margins (visible cutout is ~88% width x ~83% height)
    const ox = 56;
    const oy = 42;

    // Top row: 24H tag + Day of Week (SA/TH/...) + Date (23/03/...)
    ctx.fillStyle = onColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '700 22px "Inter", monospace';
    ctx.fillText(topLeftTag, ox + 28, oy + 76);

    ctx.font = '700 44px "Inter", monospace';
    ctx.fillText(dayText, ox + 168, oy + 48);

    drawSevenSegmentDigit(ctx, dateText[0], ox + 362, oy + 20, 34, 56, 7, onColor, offColor);
    drawSevenSegmentDigit(ctx, dateText[1], ox + 408, oy + 20, 34, 56, 7, onColor, offColor);

    // Bottom row: Large HH : MM + smaller SS seconds
    const bigY = oy + 102;
    const bigW = 60;
    const bigH = 114;
    const bigT = 12;

    drawSevenSegmentDigit(ctx, mainA[0], ox + 32, bigY, bigW, bigH, bigT, onColor, offColor);
    drawSevenSegmentDigit(ctx, mainA[1], ox + 108, bigY, bigW, bigH, bigT, onColor, offColor);

    // Blinking colon
    ctx.fillStyle = showColon ? onColor : offColor;
    ctx.fillRect(ox + 186, bigY + 28, 12, 14);
    ctx.fillRect(ox + 183, bigY + 72, 12, 14);

    drawSevenSegmentDigit(ctx, mainB[0], ox + 214, bigY, bigW, bigH, bigT, onColor, offColor);
    drawSevenSegmentDigit(ctx, mainB[1], ox + 290, bigY, bigW, bigH, bigT, onColor, offColor);

    // Seconds / centiseconds
    const secY = oy + 132;
    const secW = 42;
    const secH = 84;
    const secT = 9;
    drawSevenSegmentDigit(ctx, subC[0], ox + 372, secY, secW, secH, secT, onColor, offColor);
    drawSevenSegmentDigit(ctx, subC[1], ox + 424, secY, secW, secH, secT, onColor, offColor);

    this.lcdTexture.needsUpdate = true;

    if (this.lcdMat) {
      this.lcdMat.emissiveIntensity = this.backlightOn ? 0.65 : 0;
    }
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
        this._drawLcd();
      }
    }

    const interval = this.mode === 'stopwatch' && this.swRunning ? 50 : 200;
    if (now - this.lastClockRender >= interval) {
      this.lastClockRender = now;
      this._drawLcd();
    }
  }

  dispose() {
    this.disposed = true;
    this.lcdTexture.dispose();
  }
}
