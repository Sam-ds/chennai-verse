// Tiny first-party event log. No third-party scripts, no cookies.
// Events are pushed to window.dataLayer (ready for GTM/Plausible later) and kept
// in localStorage for the prototype dashboard.

const KEY = 'chennai-pixel-city-events-v1';
const UTM_KEY = 'chennai-pixel-city-utm-v1';
const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

function readUtm() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(UTM_KEY) || 'null');
    if (saved) return saved;
    const params = new URLSearchParams(window.location.search);
    const utm = {};
    let has = false;
    for (const key of UTM_FIELDS) {
      const value = params.get(key);
      if (value) {
        utm[key] = value;
        has = true;
      }
    }
    if (has) sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));
    return utm;
  } catch (e) {
    return {};
  }
}

export function track(name, props = {}) {
  const event = {
    name,
    props,
    ts: Date.now(),
    path: window.location.pathname,
    referrer: document.referrer || '',
    utm: readUtm(),
  };
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: name, ...props });
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    list.push(event);
    localStorage.setItem(KEY, JSON.stringify(list.slice(-250)));
  } catch (e) { /* storage disabled */ }
  if (window.__debugAnalytics) console.info('[analytics]', name, props);
  return event;
}

export function getEvents() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch (e) {
    return [];
  }
}

export function getUtm() {
  return readUtm();
}
