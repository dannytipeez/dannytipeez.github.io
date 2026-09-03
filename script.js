const typingText = document.querySelector('.typing-text');
const liveTime = document.getElementById('live-time');
const themeToggle = document.getElementById('themeToggle');
const themeToggleMobile = document.getElementById('themeToggleMobile');
const menuToggle = document.getElementById('menuToggle');
const mobileMenu = document.getElementById('mobileMenu');
const menuOverlay = document.getElementById('menuOverlay');
const sidebar = document.querySelector('.sidebar');

const phrases = ['Backend systems', 'Full-stack products', 'AI products', 'Scalable solutions'];
let phraseIndex = 0;
let charIndex = 0;
let isDeleting = false;
let pauseCount = 0;

function setMobileMenuState(open) {
  if (!mobileMenu || !menuOverlay || !menuToggle) return;

  mobileMenu.classList.toggle('open', open);
  menuOverlay.classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}

// mobile menu toggle for the top-right button
if (menuToggle) {
  menuToggle.addEventListener('click', () => {
    const isOpen = mobileMenu && mobileMenu.classList.contains('open');
    setMobileMenuState(!isOpen);
  });
}

if (menuOverlay) {
  menuOverlay.addEventListener('click', () => setMobileMenuState(false));
}

const mobileNavLinks = document.querySelectorAll('.mobile-menu .nav-link');
mobileNavLinks.forEach((link) => {
  link.addEventListener('click', () => setMobileMenuState(false));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMobileMenuState(false);
});

// sidebar scroll-spy: highlight .sidebar-link as sections enter
const sidebarLinks = document.querySelectorAll('.sidebar-link');
const sections = Array.from(document.querySelectorAll('main section[id]'));
if (sections.length && sidebarLinks.length) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        const target = document.querySelector(`.sidebar-link[href="#${id}"]`);
        if (target) {
          sidebarLinks.forEach((l) => l.classList.remove('active'));
          target.classList.add('active');
        }
      }
    });
  }, { threshold: 0.5 });
  sections.forEach((s) => observer.observe(s));
}

// close mobile sidebar when a link is clicked
sidebarLinks.forEach((l) => {
  l.addEventListener('click', () => {
    document.body.classList.remove('sidebar-open');
  });
});

function updateTyping() {
  if (!typingText) return;

  const currentPhrase = phrases[phraseIndex];

  if (!isDeleting) {
    charIndex += 1;
    typingText.textContent = currentPhrase.slice(0, charIndex);

    if (charIndex === currentPhrase.length) {
      isDeleting = true;
      pauseCount = 18;
    }
  } else {
    if (pauseCount > 0) {
      pauseCount -= 1;
      return;
    }

    charIndex -= 1;
    typingText.textContent = currentPhrase.slice(0, charIndex);

    if (charIndex === 0) {
      isDeleting = false;
      phraseIndex = (phraseIndex + 1) % phrases.length;
    }
  }
}

setInterval(updateTyping, 110);

if (liveTime) {
  const updateClock = () => {
    const now = new Date();
    const time = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: 'UTC'
    }).format(now);

    liveTime.textContent = time;
  };

  updateClock();
  setInterval(updateClock, 1000);
}

// single-button theme cycling
const themeCycle = [
  { mode: 'night', theme: 'green' },
  { mode: 'night', theme: 'blue' },
  { mode: 'night', theme: 'pink' },
  { mode: 'night', theme: 'purple' },
  { mode: 'night', theme: 'grey' },
  { mode: 'day', theme: 'green' },
  { mode: 'day', theme: 'blue' },
  { mode: 'day', theme: 'pink' },
  { mode: 'day', theme: 'purple' },
  { mode: 'day', theme: 'grey' }
];

let themeIndex = 0;
function applyThemeEntry(entry) {
  document.body.dataset.theme = entry.theme;
  document.body.dataset.mode = entry.mode;
  // ensure some CSS visibility adjustments for text/buttons
  document.documentElement.style.setProperty('--accent', getComputedStyle(document.body).getPropertyValue('--accent'));
}

[themeToggle, themeToggleMobile].forEach((button) => {
  if (!button) return;

  button.addEventListener('click', () => {
    themeIndex = (themeIndex + 1) % themeCycle.length;
    applyThemeEntry(themeCycle[themeIndex]);
  });
});

/* power button: quick toggle between night/day (keeps current accent theme) */
const powerBtn = document.querySelector('.power-btn');
function updatePowerButtonState() {
  if (!powerBtn) return;
  const isDay = document.body.classList.contains('light');
  powerBtn.setAttribute('aria-pressed', isDay ? 'true' : 'false');
}

if (powerBtn) {
  // initialize from localStorage (use body class 'light')
  const savedMode = localStorage.getItem('site-mode');
  if (savedMode === 'day') document.body.classList.add('light');
  else document.body.classList.remove('light');
  updatePowerButtonState();

  powerBtn.addEventListener('click', () => {
    const isLight = document.body.classList.toggle('light');
    localStorage.setItem('site-mode', isLight ? 'day' : 'night');
    updatePowerButtonState();
  });
}

const revealElements = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

revealElements.forEach((element) => revealObserver.observe(element));

const parallaxScenes = document.querySelectorAll('.parallax-scene');
parallaxScenes.forEach((scene) => {
  const layers = scene.querySelectorAll('.parallax-layer');

  scene.addEventListener('pointermove', (event) => {
    const rect = scene.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;

    layers.forEach((layer) => {
      const depth = Number(layer.dataset.depth || 10);
      layer.style.transform = `translate3d(${x * depth}px, ${y * depth}px, 0)`;
    });
  });

  scene.addEventListener('pointerleave', () => {
    layers.forEach((layer) => {
      layer.style.transform = 'translate3d(0, 0, 0)';
    });
  });
});

const interactiveCards = document.querySelectorAll('.tilt-card');
interactiveCards.forEach((card) => {
  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateY(-4px)`;
  });

  card.addEventListener('pointerleave', () => {
    card.style.transform = 'rotateX(0deg) rotateY(0deg) translateY(0)';
  });
});

// initial theme handled by power button/localStorage

/* ------------------------------
   Fluid smoke simulation (Stable Fluids adapted)
   - Fullscreen canvas (#smoke-canvas)
   - Pointer acts as obstacle (zeroes velocity in radius)
   - Cursor also injects small forces/density to create motion
   ------------------------------ */

(function () {
  const canvas = document.getElementById('smoke-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Low-res grid for simulation (works well for visual smoke)
  const GRID = 120; // grid resolution (GRID x GRID)
  const dt = 0.18;
  const diff = 0.0001;
  const visc = 0.00001;

  let width = 0;
  let height = 0;
  let cellW = 0;
  let cellH = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;
    cellW = width / GRID;
    cellH = height / GRID;
  }
  window.addEventListener('resize', resize);
  resize();

  // arrays (1D) with boundaries: index = (i + j*(GRID+2))
  const N = GRID;
  const size = (N + 2) * (N + 2);
  const u = new Float32Array(size); // velocity x
  const v = new Float32Array(size); // velocity y
  const uPrev = new Float32Array(size);
  const vPrev = new Float32Array(size);
  const dens = new Float32Array(size);
  const densPrev = new Float32Array(size);
  const obstacle = new Uint8Array(size); // 1 means obstacle (cursor)

  function IX(i, j) { return i + (N + 2) * j; }

  function addSource(x, s, dt) {
    for (let i = 0; i < x.length; i++) x[i] += dt * s[i];
  }

  function setBoundary(b, x) {
    for (let i = 1; i <= N; i++) {
      x[IX(0, i)]     = b === 1 ? -x[IX(1, i)] : x[IX(1, i)];
      x[IX(N + 1, i)] = b === 1 ? -x[IX(N, i)] : x[IX(N, i)];
      x[IX(i, 0)]     = b === 2 ? -x[IX(i, 1)] : x[IX(i, 1)];
      x[IX(i, N + 1)] = b === 2 ? -x[IX(i, N)] : x[IX(i, N)];
    }
    x[IX(0, 0)]             = 0.5 * (x[IX(1, 0)] + x[IX(0, 1)]);
    x[IX(0, N + 1)]         = 0.5 * (x[IX(1, N + 1)] + x[IX(0, N)]);
    x[IX(N + 1, 0)]         = 0.5 * (x[IX(N, 0)] + x[IX(N + 1, 1)]);
    x[IX(N + 1, N + 1)]     = 0.5 * (x[IX(N, N + 1)] + x[IX(N + 1, N)]);
  }

  function linSolve(b, x, x0, a, c) {
    for (let k = 0; k < 20; k++) {
      for (let i = 1; i <= N; i++) {
        for (let j = 1; j <= N; j++) {
          x[IX(i, j)] = (x0[IX(i, j)] + a*(x[IX(i-1,j)] + x[IX(i+1,j)] + x[IX(i,j-1)] + x[IX(i,j+1)]))/c;
        }
      }
      setBoundary(b, x);
    }
  }

  function diffuse(b, x, x0, diff, dt) {
    const a = dt * diff * N * N;
    linSolve(b, x, x0, a, 1 + 4 * a);
  }

  function advect(b, d, d0, u, v, dt) {
    const dt0 = dt * N;
    for (let i = 1; i <= N; i++) {
      for (let j = 1; j <= N; j++) {
        let x = i - dt0 * u[IX(i,j)];
        let y = j - dt0 * v[IX(i,j)];
        if (x < 0.5) x = 0.5; if (x > N + 0.5) x = N + 0.5;
        const i0 = Math.floor(x); const i1 = i0 + 1;
        if (y < 0.5) y = 0.5; if (y > N + 0.5) y = N + 0.5;
        const j0 = Math.floor(y); const j1 = j0 + 1;
        const s1 = x - i0; const s0 = 1 - s1;
        const t1 = y - j0; const t0 = 1 - t1;
        d[IX(i,j)] = s0*(t0*d0[IX(i0,j0)] + t1*d0[IX(i0,j1)]) + s1*(t0*d0[IX(i1,j0)] + t1*d0[IX(i1,j1)]);
      }
    }
    setBoundary(b, d);
  }

  function project(u, v, p, div) {
    for (let i = 1; i <= N; i++) {
      for (let j = 1; j <= N; j++) {
        div[IX(i,j)] = -0.5*(u[IX(i+1,j)] - u[IX(i-1,j)] + v[IX(i,j+1)] - v[IX(i,j-1)])/N;
        p[IX(i,j)] = 0;
      }
    }
    setBoundary(0, div); setBoundary(0, p);
    linSolve(0, p, div, 1, 4);
    for (let i = 1; i <= N; i++) {
      for (let j = 1; j <= N; j++) {
        u[IX(i,j)] -= 0.5 * N * (p[IX(i+1,j)] - p[IX(i-1,j)]);
        v[IX(i,j)] -= 0.5 * N * (p[IX(i,j+1)] - p[IX(i,j-1)]);
      }
    }
    setBoundary(1, u); setBoundary(2, v);
  }

  // main step
  function velStep(u, v, u0, v0, visc, dt) {
    addSource(u, u0, dt); addSource(v, v0, dt);
    // swap and diffuse
    diffuse(1, u0, u, visc, dt);
    diffuse(2, v0, v, visc, dt);
    advect(1, u, u0, u0, v0, dt);
    advect(2, v, v0, u0, v0, dt);
    project(u, v, u0, v0);
    // enforce obstacle: zero velocity where obstacle==1
    for (let i = 1; i <= N; i++) for (let j = 1; j <= N; j++) if (obstacle[IX(i,j)]) { u[IX(i,j)] = 0; v[IX(i,j)] = 0; }
  }

  function densStep(x, x0, u, v, diff, dt) {
    addSource(x, x0, dt);
    diffuse(0, x0, x, diff, dt);
    advect(0, x, x0, u, v, dt);
  }

  // helper to clear arrays
  function clearArray(arr) { arr.fill(0); }

  // Rendering density to canvas with color mapped to current theme accent
  function renderDensity() {
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation = 'lighter';
    // get accent rgb once
    const accentVal = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#63ffd3';
    let ar=99, ag=255, ab=211;
    if (accentVal.startsWith('#')) {
      try {
        const hex = accentVal.replace('#','');
        if (hex.length === 6) { ar = parseInt(hex.slice(0,2),16); ag = parseInt(hex.slice(2,4),16); ab = parseInt(hex.slice(4,6),16); }
      } catch(e){}
    }
    for (let j = 1; j <= N; j++) {
      for (let i = 1; i <= N; i++) {
        const d = dens[IX(i,j)];
        const intensity = Math.max(0, Math.min(1, d * 2.8)); // amplify density
        if (intensity > 0.006) {
          const x = Math.floor((i-1) * cellW);
          const y = Math.floor((j-1) * cellH);
          ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${Math.min(0.85, intensity * 0.6)})`;
          ctx.fillRect(x, y, Math.ceil(cellW)+1, Math.ceil(cellH)+1);
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // interaction
  let mouse = {x: width/2, y: height/2, down: false, px: 0, py: 0};
  document.addEventListener('pointermove', (e) => {
    const rect = { left:0, top:0, width: window.innerWidth, height: window.innerHeight };
    mouse.px = mouse.x; mouse.py = mouse.y;
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    // set obstacle cells around cursor
    const r = Math.max(2, Math.floor(12 * (GRID/120)));
    const gx = Math.floor((mouse.x / width) * N) + 1;
    const gy = Math.floor((mouse.y / height) * N) + 1;
    // clear obstacle
    obstacle.fill(0);
    for (let i = gx - r; i <= gx + r; i++) {
      for (let j = gy - r; j <= gy + r; j++) {
        if (i>=1 && i<=N && j>=1 && j<=N) {
          const dx = i - gx, dy = j - gy;
          if (dx*dx + dy*dy <= r*r) obstacle[IX(i,j)] = 1;
        }
      }
    }
    // inject velocity based on pointer movement (push smoke)
    const fx = (mouse.x - mouse.px) * 0.05;
    const fy = (mouse.y - mouse.py) * 0.05;
    const si = gx, sj = gy;
    if (si>=1 && si<=N && sj>=1 && sj<=N) {
      uPrev[IX(si,sj)] += fx * 0.4;
      vPrev[IX(si,sj)] += fy * 0.4 - 0.2; // slight upward buoyancy
      densPrev[IX(si,sj)] += 0.6; // inject smoke density
    }
  });

  // main loop
  function step() {
    // velocity step
    velStep(u, v, uPrev, vPrev, visc, dt);
    // density step
    densStep(dens, densPrev, u, v, diff, dt);
    // small decay for density
    for (let i=0;i<size;i++) densPrev[i] = uPrev[i] = vPrev[i] = 0;
    // render
    renderDensity();
    requestAnimationFrame(step);
  }

  // start
  step();
})();
