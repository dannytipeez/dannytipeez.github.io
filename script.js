const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.querySelector('.nav-menu');
const typingText = document.querySelector('.typing-text');
const liveTime = document.getElementById('live-time');
const phrases = ['Backend Systems', 'Full-Stack Products', 'AI powered apps', 'Scalable solutions'];
let phraseIndex = 0;
let charIndex = 0;
let isDeleting = false;
let pauseCount = 0;

if (navToggle && navMenu) {
  navToggle.addEventListener('click', () => {
    navMenu.classList.toggle('open');
  });

  document.querySelectorAll('.nav-menu a').forEach((link) => {
    link.addEventListener('click', () => {
      navMenu.classList.remove('open');
    });
  });
}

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

setInterval(updateTyping, 90);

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
  { threshold: 0.14 }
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
      const moveX = x * depth;
      const moveY = y * depth;
      layer.style.transform = `translate3d(${moveX}px, ${moveY}px, 0)`;
    });

    const card = scene.querySelector('.tilt-card');
    if (card) {
      const rotateY = x * 14;
      const rotateX = -y * 14;
      card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    }
  });

  scene.addEventListener('pointerleave', () => {
    layers.forEach((layer) => {
      layer.style.transform = 'translate3d(0, 0, 0)';
    });

    const card = scene.querySelector('.tilt-card');
    if (card) {
      card.style.transform = 'rotateX(0deg) rotateY(0deg)';
    }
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
