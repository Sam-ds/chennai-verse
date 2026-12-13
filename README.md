# Chennai Verse

An interactive 3D "million-dollar homepage" for Chennai. The city is generated
procedurally with Three.js, every glowing billboard is a sellable, tiered ad slot, and a
fast founding-sponsor landing page sits in front of it.

Payments and Tripo3D hero models are intentionally deferred.

## Run

No build step. Any static server works:

```bash
python -m http.server 5173
```

- **Landing / founding offer:** <http://localhost:5173/>
- **3D city:** <http://localhost:5173/city.html>
  - `?zone=marina` deep-links a neighbourhood (`annasalai`, `tnagar`, `omr`, `central`,
    `kathipara`, `mylapore`, `besant`).
  - `?zone=overview` starts on the whole-city view.

## What is live

### Founding flow (fast, no Three.js)
- Founding 100 counter seeded from the demo inventory, 50% founding pricing.
- 8 neighbourhood cards and a 5-tier price ladder (Mega → Micro).
- Interactive canvas preview: type a brand, tagline and colour and see the exact board.
- Share-card generator (1080×1080 PNG) for previews and reservations.
- Demo checkout drawer with GST summary, reservation storage and success state.
- First-party analytics events in `localStorage` + `window.dataLayer` (no third parties).
- SEO/OG metadata and JSON-LD offer schema.

### 3D city
- Procedural Chennai: coastline, animated Bay of Bengal, roads, river, metro viaduct,
  ~200 buildings with day/night windows and rooftop tanks.
- Marina Beach hero: lighthouse, keeper's cottage, arch, lifeguard tower, palms,
  shacks, crowd, umbrellas and boats.
- 32 billboards with hover tooltips, click-to-fly, live brand preview, demo claims,
  share cards and public/founding pricing.
- Day ↔ night blend, guided tour, auto-orbit, labels, responsive tablet/phone UI.
- Performance at Marina: ~200 draw calls / 110k triangles.

## Controls

- Drag to orbit, scroll to zoom, right-drag / two-finger drag to pan.
- Hover a board for sponsor + price. Click it to fly in and open the slot card.
- Type a brand in the card to preview it live. “Reserve” stores the demo claim locally.
- Dock: day/night, tour, orbit, labels, reset, and the Founding 100 offer.

## Status

- Phase 0 — foundations + founding flow ✅
- Phase 1 — Marina Beach ✅ (review)
- Phases 2–8 — Central, Anna Salai, T. Nagar, Mylapore, OMR, Kathipara, Besant Nagar:
  scoped in [`PLAN.md`](./PLAN.md)
- Phase 9 — traffic, metro train, final night/perf pass
- Phase 10 — Razorpay/Stripe, slot backend, sponsor uploads, Tripo3D models

Strategy docs: [`PLAN.md`](./PLAN.md), [`PRICING.md`](./PRICING.md),
[`GROWTH.md`](./GROWTH.md).

## Structure

```
index.html            founding landing page (fast, no 3D)
landing.css           landing styles
city.html             the 3D experience shell
styles.css            3D HUD styles
src/landing.js        pricing/zone rendering, preview, checkout, counter
src/pricing.js        5-tier 1,000-board model + founding cap
src/shareCard.js      1080×1080 sponsor share card
src/adArt.js          pure-canvas billboard artwork (shared 2D/3D)
src/analytics.js      first-party event log
src/main.js           renderer, camera, theme, interaction, boot
src/config.js         city data, roads, districts, cameras, tiers
src/city.js           procedural land / roads / buildings / props
src/landmarks.js      hero landmarks (Marina first)
src/billboards.js     32 boards, canvas textures, hover/selection
src/textures.js       Three.js canvas textures + signs/labels
src/ads.js            sponsor inventory + slot coordinates
src/ui.js             HUD, slot card, claim form, toasts
vendor/               local three@0.160 + OrbitControls
assets/hero-marina.jpg
```

## Deploy (Cloudflare Workers)

This is a static site. `npm run build` copies the public files into `dist/`, and
`wrangler.jsonc` publishes that directory as Workers static assets.

1. Push to `main`.
2. Workers builds the repo (`npm run build`) and deploys `dist/` with `npx wrangler deploy`.
3. `_headers` sets security and cache headers; `_redirects` maps `/` to `index.html`;
   `404.html` is served automatically for unknown paths.

Site URL: `https://www.chennaiverse.in/` (Worker custom domain). The apex redirects to `www`.

`workers.dev` URL: `https://chennai-verse.sampath681.workers.dev/`

Local preview: `npx wrangler dev` or any static server in `dist/` after `npm run build`.

Add it to **Supabase → Authentication → URL Configuration**:
- **Site URL**: `https://www.chennaiverse.in/`
- **Redirect URLs**: `https://www.chennaiverse.in/**` (keep `http://127.0.0.1:5173/**` for local).

## Supabase

- Client config: `src/supabaseConfig.js` (project URL, publishable key, `SUPABASE_SCHEMA = 'chennai'`).
- Database setup: run `supabase/schema.sql` in the Supabase SQL Editor.
- Expose the schema once: **Project Settings → API → Exposed schemas → add `chennai`**.
- Google sign-in: Supabase → Auth → Providers → Google (client ID + secret); set the redirect URI `https://<project-ref>.supabase.co/auth/v1/callback` in Google Cloud.
