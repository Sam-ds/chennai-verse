# Chennai Pixel City — staged build plan

An interactive Three.js "million-dollar homepage" for Chennai: a stylised, clickable
city where every billboard is a sellable ad slot. Payments and Tripo3D hero models are
deliberately deferred; everything ships as procedural low-poly geometry first.

## How we work

We finish **one neighbourhood at a time**. Each location gets:

1. its hero landmark + street props,
2. its billboard slots wired into the shared claim/preview flow,
3. a dedicated camera preset and zone button,
4. a screenshot review before we move to the next location.

A location is "done" when the camera preset frames it well, the landmark reads clearly
from that camera, its billboards hover/click correctly, and it holds 60fps with the rest
of the city visible.

---

## Phase 0 — Foundations & preview harness  ← current

**Shipped alongside:** a fast founding-sponsor landing page (`/`), 1,000-slot pricing
ladder, live board preview, share-card generator, Founding 100 counter and demo
reservation checkout. The 3D city now lives at `/city.html` behind “Explore”.

- Scene scaffold: renderer, sky dome, fog, sun/hemisphere/fill lights, shadows.
- Land, curved Marina coastline, animated Bay of Bengal, sand, Cooum river, roads,
  metro viaduct, procedural buildings (coloured blocks + night windows + rooftop tanks).
- Free orbit/pan/zoom camera with smooth `flyTo` limits, reset and intro flight.
- Day ↔ night theme blend (windows, street lamps, billboard glow, stars).
- Billboard engine: 32 slots, canvas artwork, frames, glow, availability markers,
  hover tooltip, click-to-inspect.
- UI shell: header stats, neighbourhood rail, detail/claim card with live ad preview,
  bottom dock (day/night, tour, auto-rotate, overview), how-it-works modal.
- Local preview at `http://localhost:5173` with `?zone=<id>` deep-links.
- **Review gate:** the shell + Marina Beach framing feel right before detailing others.

## Phase 1 — Marina Beach (first hero)

- Candy-striped lighthouse with lantern room, gallery and working night beacon.
- Keeper's cottage, beach umbrellas, sundal stalls, statues, promenade.
- 4 Marina billboards (lighthouse, beach road, promenade rooftop, mega-board).
- Camera preset framing lighthouse + sand + Bay of Bengal.
- **Review gate:** Marina screenshot signed off.

## Phase 2 — Central & Ripon

- Chennai Central: Indo-Saracenic red brick, central dome, arched facade, platform sign.
- Ripon Building: colonnade, clock tower with real clock faces, flag.
- Central facade takeover billboard + station-approach boards.
- **Review gate.**

## Phase 3 — Anna Salai & Gemini

- Gemini flyover deck, ramps, guardrails and the round Gemini building.
- Mount Road canyon rooftops; LIC-style slab tower silhouette.
- Boards on the flyover merge; toll-booth style hoarding on the service lane.
- **Review gate.**

## Phase 4 — T. Nagar

- Usman Road shopping canyon: gold/silk shopfronts, awnings, signboards, bunting.
- Pedestrian street detail and rooftop boards on the jewellery mile.
- **Review gate.**

## Phase 5 — Mylapore

- Kapaleeshwarar gopuram with tiered sculpture bands, barrel-vault crown, temple tank,
  pillared mandapam, flower market, compound wall.
- Temple-street boards and tank-corner board.
- **Review gate.**

## Phase 6 — OMR / TIDEL Park

- TIDEL Park glass cluster with mullioned curtain walls, podium, rooftop signage.
- Tech-corridor boards along the expressway and shuttle lane.
- **Review gate.**

## Phase 7 — Kathipara

- Cloverleaf interchange: elevated ring, four loop ramps, pillars, guardrails,
  landscaped centre with pond and grove.
- Interchange mega-board visible from all arms.
- **Review gate.**

## Phase 8 — Besant Nagar / Elliot's Beach

- Karl Schmidt Memorial pavilion on the sand.
- Cafe strip, promenade, beachfront boards.
- **Review gate.**

## Phase 9 — Life pass

- Traffic system: yellow/black autos, MTC buses, cars on Anna Salai / OMR / beach road.
- Metro train running the viaduct; gulls, fishing boats, animated water detail.
- Night pass: lit windows, street lamps, billboard bloom, lighthouse sweep.
- **Review gate:** performance + mobile layout.

## Phase 10 — Commercial layer & hand-off

- Real payment wiring (Razorpay/Stripe) + backend for slots (Supabase/Firebase).
- Sponsor image upload instead of canvas-drawn brands; admin moderation.
- Tripo3D `.glb` swaps for hero landmarks (Lighthouse, Central, Kapaleeshwarar,
  Kathipara) with LOD fallback.
- SEO/OG assets, analytics, deployment (Vercel/Netlify), README.

---

## Technical notes

- No build step: native ES modules + local `three@0.160` in `vendor/`.
- One procedural pipeline, deterministic seed — every reload identical.
- All billboard art is canvas-generated, so live preview needs no uploads yet.
- Claims persist in `localStorage` until a backend exists.
- Performance budget: < 250 draw calls in overview, shadows 2048px, DPR capped at 2.
