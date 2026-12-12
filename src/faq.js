import { track } from './analytics.js';

const nav = document.getElementById('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('solid', window.scrollY > 18);
}, { passive: true });

const page = /terms\.html$/.test(location.pathname) ? 'terms' : 'faq';
track(`view_${page}`);
