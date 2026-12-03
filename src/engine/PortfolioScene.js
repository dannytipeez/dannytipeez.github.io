import * as THREE from 'three';
import { Book3D, BOOK_DIMS } from './Book3D';
import { soundEffects } from './soundEffects';

export class PortfolioScene {
  constructor(container, portfolioData, callbacks = {}) {
    this.container = container;
    this.data = portfolioData;
    this.callbacks = callbacks;

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.spinAngle = -0.35; // Starts angled slightly so front cover + spine + clasps are visible right away
    this.manualPitch = 0;
    this.spinVelocityY = 0;
    this.openYaw = 0;
    this.openPitch = -0.06;
    this.mobileSide = 'right'; // 'left' | 'right' for small-screen single-page reader mode
    this.cameraLookX = 0;
    this.blogZoomed = false;
    this.blogZoomProgress = 0;
    this.blogEnterTimer = null;
    this.lastWheelTime = 0;
    this.disposed = false;

    // Pointer / drag state
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDown = null;
    this.isDraggingPage = false;
    this.isRotatingBook = false;
    this.hoveredHotspot = null;

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initSpaceEnvironment();
    this._initBook();
    this._bindEvents();
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070a12');
    this.scene.fog = new THREE.FogExp2('#070a12', 0.022);

    this.camera = new THREE.PerspectiveCamera(40, this.width / this.height, 0.1, 160);
    this.camera.position.set(0, 0.25, 7.2);
    this.cameraTarget = new THREE.Vector3(0, 0, 0);
  }

  _initLights() {
    // Soft ambient cosmic fill
    const hemi = new THREE.HemisphereLight('#b8c7eb', '#2a1a12', 0.72);
    this.scene.add(hemi);

    // Warm key light (highlights leather grain, embossed gold lettering, and readable parchment)
    this.keyLight = new THREE.DirectionalLight('#fff1d6', 2.05);
    this.keyLight.position.set(3.8, 5.2, 7.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 22;
    this.keyLight.shadow.camera.left = -5;
    this.keyLight.shadow.camera.right = 5;
    this.keyLight.shadow.camera.top = 5;
    this.keyLight.shadow.camera.bottom = -5;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    // Cool cosmic rim light from behind-left
    const rimLight = new THREE.DirectionalLight('#7ea6ff', 1.15);
    rimLight.position.set(-5.5, 2.5, -5.0);
    this.scene.add(rimLight);

    // Warm gold specular kicker from right-front so clasps & gold title gleam while spinning
    const goldAccent = new THREE.PointLight('#ffd27d', 1.4, 18);
    goldAccent.position.set(3.2, -1.8, 4.5);
    this.scene.add(goldAccent);
  }

  _initSpaceEnvironment() {
    // 1. Deep multi-layered starfield
    const createStarLayer = (count, radiusMin, radiusMax, size, colorHex, opacity) => {
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const r = radiusMin + Math.random() * (radiusMax - radiusMin);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      // Soft circular star sprite texture
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.3, 'rgba(255,255,255,0.65)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);

      const mat = new THREE.PointsMaterial({
        size,
        map: new THREE.CanvasTexture(c),
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      return new THREE.Points(geo, mat);
    };

    this.starFieldFar = createStarLayer(1400, 18, 65, 0.24, '#dbe7ff', 0.85);
    this.starFieldMid = createStarLayer(420, 10, 34, 0.34, '#ffe6b8', 0.72);
    this.goldenDust = createStarLayer(140, 3.6, 12, 0.16, '#ffcf70', 0.55);

    this.scene.add(this.starFieldFar);
    this.scene.add(this.starFieldMid);
    this.scene.add(this.goldenDust);

    // 2. Subtle cosmic nebula glow sprites far behind the book
    const createNebula = (color1, color2, x, y, z, scale) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
      g.addColorStop(0, color1);
      g.addColorStop(0.5, color2);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);

      const mat = new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x, y, z);
      sprite.scale.set(scale, scale, 1);
      return sprite;
    };

    this.scene.add(createNebula('rgba(62, 92, 168, 0.18)', 'rgba(30, 44, 96, 0.06)', -8, 4, -22, 26));
    this.scene.add(createNebula('rgba(156, 86, 46, 0.15)', 'rgba(84, 38, 20, 0.04)', 9, -4, -24, 24));
    this.scene.add(createNebula('rgba(96, 62, 148, 0.14)', 'rgba(42, 26, 74, 0.03)', 0, 1, -28, 30));
  }

  _initBook() {
    this.book = new Book3D(this.data);
    this.scene.add(this.book.root);
    this._emitSpreadChange();
  }

  isSinglePageMode() {
    const aspect = this.width / Math.max(1, this.height);
    return this.width < 820 || aspect < 1.05;
  }

  // Public API for React HUD
  openBook() {
    if (this.book.targetSpread === 0) {
      this._normalizeSpinForOpen();
      this.mobileSide = 'right'; // Start on Page 01 (Table of Contents)
      this.book.setSpread(1);
      soundEffects.playBookOpen();
      this._emitSpreadChange();
    }
  }

  closeBook() {
    if (this.book.targetSpread !== 0) {
      this.book.setSpread(0);
      soundEffects.playBookOpen();
      this._emitSpreadChange();
    }
  }

  goToSpread(spread, sideOverride = null) {
    const prev = this.book.targetSpread;
    if (spread === 0) {
      this.closeBook();
      return;
    }
    if (sideOverride) {
      this.mobileSide = sideOverride;
    } else {
      this.mobileSide = spread === 1 ? 'right' : 'left';
    }
    if (spread === prev) {
      this._emitSpreadChange();
      return;
    }
    if (prev === 0 && spread > 0) {
      this._normalizeSpinForOpen();
      soundEffects.playBookOpen();
    } else {
      soundEffects.playPageFlip();
    }
    this.book.setSpread(spread);
    this._emitSpreadChange();
  }

  nextSpread() {
    if (this.book.targetSpread === 0) {
      this.openBook();
      return;
    }

    if (this.isSinglePageMode()) {
      const s = this.book.targetSpread;
      // If on left page and there's a right content page on this spread (spreads 2..6), pan to right page
      if (this.mobileSide === 'left' && s < this.book.totalSpreads) {
        this.mobileSide = 'right';
        this._emitSpreadChange();
        return;
      }
      // Otherwise flip to next spread's left page
      if (s < this.book.totalSpreads) {
        this.mobileSide = 'left';
        this.goToSpread(s + 1, 'left');
        return;
      }
      // On the last page (Page 12 Colophon), close the book!
      this.closeBook();
      return;
    }

    if (this.book.targetSpread < this.book.totalSpreads) {
      this.goToSpread(this.book.targetSpread + 1);
    } else {
      // Scrolling/clicking past the last spread closes the book back into space
      this.closeBook();
    }
  }

  prevSpread() {
    if (this.book.targetSpread === 0) return;

    if (this.isSinglePageMode()) {
      const s = this.book.targetSpread;
      // If on right page of spreads 2..6, pan back to left page
      if (this.mobileSide === 'right' && s > 1) {
        this.mobileSide = 'left';
        this._emitSpreadChange();
        return;
      }
      // Otherwise flip back to previous spread's right page
      if (s > 1) {
        this.mobileSide = 'right';
        this.goToSpread(s - 1, 'right');
        return;
      }
      // On Spread 1 (Table of Contents), close the book
      this.closeBook();
      return;
    }

    if (this.book.targetSpread > 1) {
      this.goToSpread(this.book.targetSpread - 1);
    } else if (this.book.targetSpread === 1) {
      this.closeBook();
    }
  }

  _normalizeSpinForOpen() {
    const twoPi = Math.PI * 2;
    this.spinAngle = ((this.spinAngle % twoPi) + twoPi) % twoPi;
    if (this.spinAngle > Math.PI) this.spinAngle -= twoPi;
  }

  _emitSpreadChange() {
    if (this.callbacks.onSpreadChange) {
      this.callbacks.onSpreadChange(this.book.targetSpread, this.book.totalSpreads, {
        singlePage: this.isSinglePageMode(),
        side: this.mobileSide,
      });
    }
  }

  _updatePointer(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  _raycastBook() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.book.getInteractiveMeshes(), false);
    return hits.length > 0 ? hits[0] : null;
  }

  _findHotspotAtHit(hit) {
    if (!hit || !hit.uv || !hit.object.userData.hotspots) return null;
    const hotspots = hit.object.userData.hotspots;
    // Canvas y = 0 is top, Three.js UV v = 1 is top
    const u = hit.uv.x;
    const v = 1 - hit.uv.y;

    for (const hs of hotspots) {
      const r = hs.rect;
      if (u >= r.x && u <= r.x + r.w && v >= r.y && v <= r.y + r.h) {
        return hs;
      }
    }
    return null;
  }

  zoomIntoBlog(postId = null) {
    if (this.blogZoomed) return;
    this.blogZoomed = true;
    this.openYaw = 0;
    this.openPitch = 0;
    this.callbacks.onBlogZoomStart?.();
    if (this.blogEnterTimer) clearTimeout(this.blogEnterTimer);
    this.blogEnterTimer = setTimeout(() => {
      if (!this.disposed && this.blogZoomed) {
        this.callbacks.onBlogEnter?.(postId);
      }
    }, 340);
  }

  zoomOutOfBlog() {
    if (this.blogEnterTimer) {
      clearTimeout(this.blogEnterTimer);
      this.blogEnterTimer = null;
    }
    this.blogZoomed = false;
  }

  _handleHotspotAction(hs) {
    if (!hs) return;
    if (hs.type === 'gotoSpread') {
      this.goToSpread(hs.payload.spread);
    } else if (hs.type === 'closeBook') {
      this.closeBook();
    } else if (hs.type === 'openBlog') {
      this.zoomIntoBlog(hs.payload?.postId ?? null);
    } else if (this.callbacks.onHotspotClick) {
      this.callbacks.onHotspotClick(hs);
    }
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onResize = () => {
      this.width = this.container.clientWidth || window.innerWidth;
      this.height = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(this.width, this.height);
      this._emitSpreadChange();
    };

    this._onWheel = (e) => {
      // Don't hijack scroll if a modal or fullscreen blog is open
      if (this.blogZoomed || (this.callbacks.isModalOpen && this.callbacks.isModalOpen())) return;
      e.preventDefault();
      const now = performance.now();
      if (now - this.lastWheelTime < 480) return;
      if (Math.abs(e.deltaY) < 12) return;
      this.lastWheelTime = now;

      // On Page 09 (Blog page — right page of Spread 5), scrolling down while on/over the blog page zooms into the full blog!
      if (e.deltaY > 0 && this.book.targetSpread === 5) {
        const onMobileBlogPage = this.isSinglePageMode() && this.mobileSide === 'right';
        const hit = this._raycastBook();
        const overBlogPage =
          !this.isSinglePageMode() &&
          ((hit && hit.object.userData.role === 'pageFace' && hit.object.userData.side === 'front') ||
            this.pointer.x > 0.02);

        if (onMobileBlogPage || overBlogPage) {
          this.zoomIntoBlog(null);
          return;
        }
      }

      if (e.deltaY > 0) {
        this.nextSpread();
      } else {
        this.prevSpread();
      }
    };

    this._onPointerDown = (e) => {
      if (this.callbacks.isModalOpen && this.callbacks.isModalOpen()) return;
      if (e.button !== 0 && e.button !== 2 && e.pointerType === 'mouse') return;
      this._updatePointer(e.clientX, e.clientY);
      const hit = this._raycastBook();

      this.pointerDown = {
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        button: e.button,
        hit,
        hotspot: this._findHotspotAtHit(hit),
      };
      this.isDraggingPage = false;
      this.isRotatingBook = false;

      // Closed book: dragging rotates the book in 3D
      if (this.book.targetSpread === 0) {
        this.pointerDown.mode = 'rotateClosed';
      } else if (e.button === 2 || !hit) {
        // Open book: dragging space background or right-click dragging rotates the open book in 3D
        this.pointerDown.mode = 'rotateOpen';
      } else if (hit.object.userData.role === 'backCover') {
        // On last spread, dragging/clicking right inside back cover closes the book
        this.pointerDown.mode = 'closeCover';
        this.pointerDown.dragSide = 'next';
      } else if (hit.object.userData.role === 'frontCover') {
        // On first spread, dragging/clicking left inside front cover closes the book
        this.pointerDown.mode = 'closeCover';
        this.pointerDown.dragSide = 'prev';
      } else if (hit.object.userData.role === 'pageFace') {
        // Open book: dragging on a page flips it like FlipHTML
        const side = hit.object.userData.side;
        this.pointerDown.mode = 'flipPage';
        this.pointerDown.dragSide = side === 'front' ? 'next' : 'prev';
      } else {
        this.pointerDown.mode = 'rotateOpen';
      }
    };

    this._onPointerMove = (e) => {
      this._updatePointer(e.clientX, e.clientY);

      if (this.pointerDown) {
        const dxTotal = e.clientX - this.pointerDown.x;
        const dyTotal = e.clientY - this.pointerDown.y;
        const dxStep = e.clientX - this.pointerDown.lastX;
        const dyStep = e.clientY - this.pointerDown.lastY;
        this.pointerDown.lastX = e.clientX;
        this.pointerDown.lastY = e.clientY;

        // 1. Click-and-drag to rotate closed book in 3D
        if (this.pointerDown.mode === 'rotateClosed') {
          if (!this.isRotatingBook && Math.hypot(dxTotal, dyTotal) > 5) {
            this.isRotatingBook = true;
            dom.style.cursor = 'grabbing';
          }
          if (this.isRotatingBook) {
            this.spinAngle += dxStep * 0.0085;
            this.spinVelocityY = dxStep * 0.0085;
            this.manualPitch = THREE.MathUtils.clamp(this.manualPitch + dyStep * 0.0065, -0.78, 0.78);
            return;
          }
        }

        // 2. Click-and-drag background (or right-drag) to rotate open book in 3D
        if (this.pointerDown.mode === 'rotateOpen') {
          if (!this.isRotatingBook && Math.hypot(dxTotal, dyTotal) > 5) {
            this.isRotatingBook = true;
            dom.style.cursor = 'grabbing';
          }
          if (this.isRotatingBook) {
            this.openYaw = THREE.MathUtils.clamp(this.openYaw + dxStep * 0.006, -0.75, 0.75);
            this.openPitch = THREE.MathUtils.clamp(this.openPitch + dyStep * 0.005, -0.65, 0.55);
            return;
          }
        }

        // 3. Active drag-to-flip interaction on open pages
        if (this.pointerDown.mode === 'flipPage' && this.pointerDown.dragSide && this.book.targetSpread > 0) {
          if (!this.isDraggingPage && Math.abs(dxTotal) > 10) {
            const started = this.book.startDrag(this.pointerDown.dragSide);
            if (started) {
              this.isDraggingPage = true;
              dom.style.cursor = 'grabbing';
            }
          }

          if (this.isDraggingPage) {
            const dragSpan = Math.max(220, this.width * 0.34);
            if (this.pointerDown.dragSide === 'next') {
              const p = THREE.MathUtils.clamp(-dxTotal / dragSpan, 0.02, 0.98);
              this.book.updateDrag(p);
            } else {
              const p = THREE.MathUtils.clamp(1 - dxTotal / dragSpan, 0.02, 0.98);
              this.book.updateDrag(p);
            }
            return;
          }
        }
      }

      // Hover detection for cursor & subtle page corner curl
      const hit = this._raycastBook();
      if (!hit) {
        this.book.setHoverEdge(null, 0);
        this.book.setMedallionHover(false);
        dom.style.cursor = 'grab';
        if (this.hoveredHotspot) {
          this.hoveredHotspot = null;
          this.callbacks.onHoverLabel?.(null);
        }
        return;
      }

      if (this.book.targetSpread === 0) {
        if (hit.object.userData.role === 'easterEggMedallion') {
          this.book.setMedallionHover(true);
          dom.style.cursor = 'pointer';
          this.callbacks.onHoverLabel?.('Inspect Glowing Relic');
          return;
        }
        this.book.setMedallionHover(false);
        dom.style.cursor = 'grab';
        this.callbacks.onHoverLabel?.('Drag to rotate · Scroll or click to open');
        return;
      }
      this.book.setMedallionHover(false);

      const hs = this._findHotspotAtHit(hit);
      if (hs) {
        this.book.setHoverEdge(null, 0);
        dom.style.cursor = 'pointer';
        if (this.hoveredHotspot?.id !== hs.id) {
          this.hoveredHotspot = hs;
          this.callbacks.onHoverLabel?.(hs.label);
        }
        return;
      }

      if (this.hoveredHotspot) {
        this.hoveredHotspot = null;
        this.callbacks.onHoverLabel?.(null);
      }

      if (hit.object.userData.role === 'pageFace' && hit.uv) {
        const side = hit.object.userData.side;
        if (side === 'front' && hit.uv.x > 0.68) {
          this.book.setHoverEdge('right', THREE.MathUtils.clamp((hit.uv.x - 0.68) / 0.32, 0, 1));
          dom.style.cursor = 'grab';
        } else if (side === 'back' && hit.uv.x < 0.32) {
          this.book.setHoverEdge('left', THREE.MathUtils.clamp((0.32 - hit.uv.x) / 0.32, 0, 1));
          dom.style.cursor = 'grab';
        } else {
          this.book.setHoverEdge(null, 0);
          dom.style.cursor = 'grab';
        }
      }
    };

    this._onPointerUp = (e) => {
      if (!this.pointerDown) return;

      if (this.isRotatingBook) {
        this.isRotatingBook = false;
        this.pointerDown = null;
        dom.style.cursor = 'grab';
        return;
      }

      if (this.pointerDown.mode === 'closeCover') {
        const dx = e.clientX - this.pointerDown.x;
        const dist = Math.hypot(dx, e.clientY - this.pointerDown.y);
        if (
          dist < 12 ||
          (this.pointerDown.dragSide === 'next' && dx < -45) ||
          (this.pointerDown.dragSide === 'prev' && dx > 45)
        ) {
          this.closeBook();
        }
        this.pointerDown = null;
        return;
      }

      if (this.isDraggingPage) {
        const dxTotal = e.clientX - this.pointerDown.x;
        const dragSide = this.pointerDown.dragSide;
        const res = this.book.endDrag();
        if (res.changed) {
          soundEffects.playPageFlip();
          if (this.isSinglePageMode()) {
            this.mobileSide = dragSide === 'next' ? 'left' : 'right';
          }
          this._emitSpreadChange();
        } else if (this.isSinglePageMode()) {
          // On small screens, swiping toward the opposite half of the same open spread pans to that page!
          if (dragSide === 'prev' && dxTotal < -45) {
            this.nextSpread();
          } else if (dragSide === 'next' && dxTotal > 45) {
            this.prevSpread();
          }
        }
        this.isDraggingPage = false;
        this.pointerDown = null;
        dom.style.cursor = 'default';
        return;
      }

      const dist = Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y);
      if (dist < 10 && this.pointerDown.button === 0 && this.pointerDown.hit) {
        if (this.book.targetSpread === 0) {
          if (this.pointerDown.hit.object.userData.role === 'easterEggMedallion') {
            soundEffects.playEasterEggChime();
            this.callbacks.onEasterEggClick?.();
            this.pointerDown = null;
            return;
          }
          this.openBook();
        } else if (this.pointerDown.hotspot) {
          this._handleHotspotAction(this.pointerDown.hotspot);
        } else if (this.pointerDown.hit.object.userData.role === 'pageFace' && this.pointerDown.hit.uv) {
          const side = this.pointerDown.hit.object.userData.side;
          const u = this.pointerDown.hit.uv.x;
          if (side === 'front' && u > 0.72) {
            this.nextSpread();
          } else if (side === 'back' && u < 0.28) {
            this.prevSpread();
          }
        }
      }

      this.pointerDown = null;
    };

    this._onContextMenu = (e) => {
      e.preventDefault();
    };

    this._onKeyDown = (e) => {
      if (this.callbacks.isModalOpen && this.callbacks.isModalOpen()) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        this.nextSpread();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        this.prevSpread();
      } else if (e.key === 'Escape' && this.book.targetSpread > 0) {
        this.closeBook();
      }
    };

    window.addEventListener('resize', this._onResize);
    dom.addEventListener('wheel', this._onWheel, { passive: false });
    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
  }

  _computeResponsiveCameraZ(isOpen) {
    const aspect = this.width / Math.max(1, this.height);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);

    if (!isOpen) {
      const neededH = BOOK_DIMS.coverH * 1.48;
      const zByH = neededH / (2 * Math.tan(fovRad / 2));
      const neededW = BOOK_DIMS.coverW * 1.72;
      const zByW = neededW / (2 * Math.tan(fovRad / 2) * aspect);
      return Math.max(zByH, zByW, 6.2);
    }

    // Small screen / portrait: zoom in to frame ONE page cleanly so text is large and easy to read!
    if (this.isSinglePageMode()) {
      const singleW = BOOK_DIMS.pageW * 1.14;
      const singleH = BOOK_DIMS.pageH * 1.24;
      const zByH = singleH / (2 * Math.tan(fovRad / 2));
      const zByW = singleW / (2 * Math.tan(fovRad / 2) * aspect);
      return Math.max(zByH, zByW, 4.9);
    }

    // Desktop / wide screen: frame full two-page spread comfortably
    const spreadW = BOOK_DIMS.coverW * 2.14;
    const spreadH = BOOK_DIMS.coverH * 1.22;
    const zByH = spreadH / (2 * Math.tan(fovRad / 2));
    const zByW = spreadW / (2 * Math.tan(fovRad / 2) * aspect);
    return Math.max(zByH, zByW, 6.0);
  }

  _animate() {
    if (this.disposed) return;
    requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    this.book.update(dt);

    const isOpen = this.book.targetSpread > 0;
    const op = this.book.openProgress;
    const smooth = 1 - Math.exp(-5.0 * dt);

    // 1. Book floating straight in space & spinning continuously on its Y-axis when closed!
    if (!isOpen) {
      if (!this.isRotatingBook) {
        // Carry subtle drag momentum, then resume smooth cosmic axis spin
        this.spinAngle += dt * 0.52 + this.spinVelocityY;
        this.spinVelocityY *= Math.pow(0.08, dt);
        this.manualPitch = THREE.MathUtils.lerp(this.manualPitch, 0, dt * 1.4);
      }
      this.book.root.rotation.y = this.spinAngle;
      this.book.root.rotation.x = THREE.MathUtils.lerp(this.book.root.rotation.x, this.manualPitch, smooth * 1.6);
      this.book.root.rotation.z = THREE.MathUtils.lerp(this.book.root.rotation.z, 0, smooth);
      // Upright / straight in space with gentle cosmic levitation bob
      this.book.root.position.y = Math.sin(this.elapsed * 1.25) * 0.14;
      // Reset open orientation for next open
      this.openYaw = 0;
      this.openPitch = -0.06;
    } else {
      // Smoothly unwind rotation to face the camera (plus any manual drag-rotation on background)
      this.spinAngle = THREE.MathUtils.lerp(this.spinAngle, this.openYaw, smooth);
      this.book.root.rotation.y = this.spinAngle;
      this.book.root.position.y = THREE.MathUtils.lerp(
        this.book.root.position.y,
        Math.sin(this.elapsed * 0.85) * 0.02 + 0.08,
        smooth
      );
      this.book.root.rotation.x = THREE.MathUtils.lerp(this.book.root.rotation.x, this.openPitch, smooth);
      this.book.root.rotation.z = THREE.MathUtils.lerp(this.book.root.rotation.z, 0, smooth);
    }

    // 2. Smooth responsive camera framing + cinematic zoom into Page 09 (Blog)
    const blogSmooth = 1 - Math.exp(-7.2 * dt);
    this.blogZoomProgress = THREE.MathUtils.lerp(this.blogZoomProgress, this.blogZoomed ? 1 : 0, blogSmooth);
    const bz = this.blogZoomProgress;

    const baseTargetZ = this._computeResponsiveCameraZ(isOpen);
    const baseTargetY = isOpen ? -0.02 : 0.12;
    let baseTargetX = 0;
    if (isOpen && this.isSinglePageMode()) {
      baseTargetX = this.mobileSide === 'left' ? -BOOK_DIMS.pageW * 0.51 : BOOK_DIMS.pageW * 0.51;
    } else if (!isOpen) {
      baseTargetX = this.pointer.x * 0.16;
    }

    const blogCenterX = BOOK_DIMS.pageW * 0.5;
    const targetX = THREE.MathUtils.lerp(baseTargetX, blogCenterX, bz);
    const targetY = THREE.MathUtils.lerp(baseTargetY, 0.05, bz);
    const targetZ = THREE.MathUtils.lerp(baseTargetZ, 1.55, bz);
    const lookTargetX = THREE.MathUtils.lerp(isOpen && this.isSinglePageMode() ? baseTargetX : 0, blogCenterX, bz);

    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetZ, smooth * (1 + bz * 0.8));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetY, smooth * (1 + bz * 0.8));
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, smooth * (1 + bz * 0.8));
    this.cameraLookX = THREE.MathUtils.lerp(this.cameraLookX, lookTargetX, smooth * (1 + bz * 0.8));
    this.camera.lookAt(this.cameraLookX, isOpen ? 0.04 : 0, 0);

    // 3. Gentle cosmic starfield & golden dust drift
    this.starFieldFar.rotation.y += dt * 0.012;
    this.starFieldMid.rotation.y -= dt * 0.02;
    this.goldenDust.rotation.y += dt * 0.045;
    this.goldenDust.position.y = Math.sin(this.elapsed * 0.4) * 0.25;

    // Slightly brighten warm key light when reading pages
    this.keyLight.intensity = THREE.MathUtils.lerp(2.0, 2.25, op);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    if (this.blogEnterTimer) clearTimeout(this.blogEnterTimer);
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this._onResize);
    dom.removeEventListener('wheel', this._onWheel);
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    this.renderer.dispose();
    if (dom.parentNode) dom.parentNode.removeChild(dom);
  }
}
