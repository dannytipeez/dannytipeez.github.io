const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.querySelector('.nav-menu');
const typingText = document.querySelector('.typing-text');
const phrases = ['terminal UI', 'neon interfaces', 'secure systems', 'rapid animations'];
let wordIndex = 0;
let charIndex = 0;
let isDeleting = false;
let pauseCount = 0;

if (navToggle && navMenu) {
  navToggle.addEventListener('click', () => {
    navMenu.classList.toggle('open');
    navToggle.classList.toggle('open');
  });
  document.querySelectorAll('.nav-menu a').forEach(link => {
    link.addEventListener('click', () => {
      navMenu.classList.remove('open');
      navToggle.classList.remove('open');
    });
  });
}

function updateTyping() {
  const current = phrases[wordIndex];
  if (!isDeleting) {
    charIndex++;
    typingText.textContent = current.slice(0, charIndex);
    if (charIndex === current.length) {
      pauseCount = 10;
      isDeleting = true;
    }
  } else {
    if (pauseCount > 0) {
      pauseCount--;
      return;
    }
    charIndex--;
    typingText.textContent = current.slice(0, charIndex);
    if (charIndex === 0) {
      isDeleting = false;
      wordIndex = (wordIndex + 1) % phrases.length;
    }
  }
}

setInterval(updateTyping, 90);

const revealElements = document.querySelectorAll('.reveal');
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.18 });

revealElements.forEach(el => observer.observe(el));
