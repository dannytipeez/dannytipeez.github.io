import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { X } from 'lucide-react';
import { Watch3D } from '../engine/Watch3D';
import { soundEffects } from '../engine/soundEffects';

export default function WatchOverlay({ onClose }) {
  const mountRef = useRef(null);
  const watchRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [modeLabel, setModeLabel] = useState('CLOCK');
  const [lightActive, setLightActive] = useState(false);

  const triggerWatchButton = (btnName) => {
    if (!watchRef.current) return;
    watchRef.current.pressButton(btnName);
    soundEffects.playWatchBeep();
    setModeLabel(watchRef.current.mode === 'clock' ? 'CLOCK' : 'STOPWATCH');
    setLightActive(watchRef.current.backlightOn);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio metallic environment map so brushed stainless-steel looks photorealistic
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 120);
    let targetZoom = width < 640 ? 12.2 : 9.8;
    camera.position.set(0, 0.0, targetZoom);

    // Balanced studio lighting so dark weathered metal & bright LCD both read crisply
    const hemi = new THREE.HemisphereLight('#f2f6ff', '#26282e', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fffaf0', 2.4);
    keyLight.position.set(3.5, 4.5, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#a8ccff', 1.6);
    rimLight.position.set(-5, 2, -4);
    scene.add(rimLight);

    const frontFill = new THREE.PointLight('#ffffff', 1.1, 24);
    frontFill.position.set(0, 0.5, 6);
    scene.add(frontFill);

    const watch = new Watch3D();
    watchRef.current = watch;
    watch.load(
      () => {
        if (!disposed) setLoading(false);
      },
      () => {
        if (!disposed) setLoading(false);
      }
    );

    // Start facing cleanly toward the viewer at a slight dramatic 3/4 angle
    let rotY = -0.22;
    let rotX = 0.06;
    let velY = 0;
    let velX = 0;
    let popScale = 0.01;
    watch.root.scale.setScalar(popScale);
    scene.add(watch.root);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let drag = null;

    const updatePointer = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e) => {
      updatePointer(e);
      drag = {
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
      };
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e) => {
      updatePointer(e);
      if (drag) {
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) {
          drag.moved = true;
        }
        rotY += dx * 0.0095;
        rotX = THREE.MathUtils.clamp(rotX + dy * 0.008, -1.1, 1.1);
        velY = dx * 0.008;
        velX = dy * 0.006;
        return;
      }

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(watch.getButtonHitMeshes(), false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onPointerUp = (e) => {
      if (!drag) return;
      const wasClick = !drag.moved;
      drag = null;
      renderer.domElement.style.cursor = 'grab';

      if (wasClick) {
        updatePointer(e);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(watch.getButtonHitMeshes(), false);
        if (hits.length > 0 && hits[0].object.userData.watchButton) {
          triggerWatchButton(hits[0].object.userData.watchButton);
        }
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      targetZoom = THREE.MathUtils.clamp(targetZoom + e.deltaY * 0.005, 4.4, 18.0);
    };

    const onResize = () => {
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      if (disposed) return;
      requestAnimationFrame(animate);

      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      // Smooth spring pop-in once GLTF model is loaded
      if (watch.loaded) {
        popScale = THREE.MathUtils.lerp(popScale, 1, 1 - Math.exp(-8 * dt));
        watch.root.scale.setScalar(popScale);
      }

      // Gentle idle float & drag inertia
      if (!drag) {
        rotY += velY + dt * 0.12;
        rotX = THREE.MathUtils.clamp(rotX + velX, -1.15, 1.15);
        velY *= Math.pow(0.05, dt);
        velX *= Math.pow(0.05, dt);
      }
      watch.root.rotation.y = rotY;
      watch.root.rotation.x = rotX;
      watch.root.position.y = Math.sin(elapsed * 1.4) * 0.08;

      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZoom, 1 - Math.exp(-7 * dt));
      camera.lookAt(0, 0, 0);

      watch.update(dt);
      setLightActive(watch.backlightOn);
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      disposed = true;
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      watch.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
    };
  }, [onClose]);

  return (
    <div className="watch-overlay" role="dialog" aria-modal="true" aria-label="Interactive 3D RISTO Watch">
      <div className="watch-canvas-host" ref={mountRef} />

      {loading && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            fontFamily: '"Cinzel", Georgia, serif',
            fontSize: '12px',
            letterSpacing: '0.2em',
            color: '#e6bf67',
            zIndex: 3,
            pointerEvents: 'none',
          }}
        >
          LOADING WATCH MODEL...
        </div>
      )}

      <div className="watch-header">
        <div className="watch-title-group">
          <div className="watch-eyebrow">HIDDEN RELIC</div>
          <div className="watch-name">RISTO · ALARM CHRONO</div>
        </div>
        <button className="watch-close-btn" onClick={onClose} aria-label="Close Watch">
          <X size={18} />
        </button>
      </div>

      <div className="watch-controls">
        <button
          className={`watch-hw-btn ${lightActive ? 'is-lit' : ''}`}
          onClick={() => triggerWatchButton('light')}
          title="Toggle ElectroLuminescence Backlight"
        >
          LIGHT
        </button>
        <button
          className="watch-hw-btn"
          onClick={() => triggerWatchButton('mode')}
          title="Switch between Live Clock and Stopwatch"
        >
          MODE · {modeLabel}
        </button>
        <button
          className="watch-hw-btn"
          onClick={() => triggerWatchButton('startStop')}
          title="Toggle 24H/12H in Clock mode or Start/Stop Stopwatch"
        >
          START / STOP
        </button>
      </div>

      <div className="watch-hint">Drag to rotate · Scroll to zoom · Click watch buttons</div>
    </div>
  );
}
