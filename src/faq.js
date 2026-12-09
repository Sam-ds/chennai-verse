import { track } from './analytics.js';

const nav = document.getElementById('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('solid', window.scrollY > 18);
}, { passive: true });

track('view_faq');
