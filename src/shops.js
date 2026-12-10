import { saveShopRequest, shopEmailLink } from './shopDb.js?v=1';
import { getAccount } from './account.js?v=8';

const $ = (id) => document.getElementById(id);
const grid = $('shop-grid');
const modal = $('shop-modal');
const form = $('shop-form');
const success = $('shop-success');
const planEl = $('shop-plan');
const eyebrow = $('shop-eyebrow');
const title = $('shop-title');
const emailLink = $('shop-email-link');
let selected = 1;

function planFor(n) {
  return n <= 5 ? { label: 'Free for the first month', price: 0 } : { label: '₹500 / month', price: 500 };
}

for (let i = 1; i <= 50; i++) {
  const plan = planFor(i);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `shop-card${i <= 5 ? ' free' : ''}`;
  b.innerHTML = `<span class="no">${String(i).padStart(2, '0')}</span><span class="status">${i <= 5 ? 'Free' : '₹500/mo'}</span>`;
  b.addEventListener('click', () => openShop(i));
  grid.appendChild(b);
}

function openShop(n) {
  selected = n;
  const plan = planFor(n);
  eyebrow.textContent = `Shop ${String(n).padStart(2, '0')}`;
  title.textContent = 'Open this shop.';
  planEl.textContent = plan.label;
  form.hidden = false;
  success.hidden = true;
  form.reset();
  modal.hidden = false;
  setTimeout(() => $('shop-name').focus(), 100);
}

function closeShop() {
  modal.hidden = true;
}

$('shop-close').addEventListener('click', closeShop);
modal.addEventListener('click', (e) => { if (e.target === modal) closeShop(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeShop(); });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = {
    userId: getAccount()?.id || null,
    shopNo: selected,
    name: $('shop-name').value.trim(),
    tagline: $('shop-tagline').value.trim(),
    website: $('shop-website').value.trim(),
    email: $('shop-email').value.trim(),
  };
  if (!data.name || !data.email) return;
  const link = shopEmailLink(data);
  emailLink.href = link;
  form.hidden = true;
  success.hidden = false;
  try { await saveShopRequest(data); } catch (err) { /* email path still works */ }
});

$('shop-again').addEventListener('click', closeShop);
