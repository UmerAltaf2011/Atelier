# Atelier — playful, full-stack edition

React front end + a Node backend, with local and Vercel deployment paths.

- **Catalogue** from public demo feeds and illustrative style references, with a 228-brand directory (brand favicons load live)
- **Live FX** for ~160 currencies, auto-selected from your location
- **Live location**: precise GPS, IP fallback, any-city search, optional live sync while travelling
- **Live weather** (Open-Meteo) feeding the stylist and the wardrobe
- **AI stylist chatbot** (Claude / OpenAI if you add a key, built-in stylist otherwise), history saved per user
- **Auto-saving accounts**: visitors start with a guest account; connect Neon Postgres on Vercel for persistent wardrobes, Style DNA, looks, currency, location and chat across visits. Export / delete from the Account page.
- **Animations**: cinematic scrolling photo columns, split-text headline, magnetic buttons, 3D-tilt cards, scroll-linked timeline, count-ups, marquees, page transitions, spring drawers. Respects "reduce motion".

## What's new in this version

- **3D mannequin** (`src/components/Mannequin3D.jsx`, three.js): re-dresses itself for every style archetype. Drag to spin. It appears in the Home "Vibe studio" and on your quiz result. No model files to download.
- **18 style archetypes** (`server/data/archetypes.js`): Easy Casual, Business Casual, Floral Romantic, Old Money, Minimalist, Starboy, Streetwear, Quiet Luxury, Preppy, Boho, Athleisure, Y2K Pop, Dark Academia, Grunge, Desi Classic, Desi Festive, Gorpcore, Retro Vintage. Add one by adding an entry there.
- **Quiz that never repeats** (`server/quiz.js`): 6 questions per run. With an AI key, each question is generated fresh from your earlier answers. Without one, a shuffled 14-question bank is used and the questions you've already seen are skipped next time. The stylist chat also ends each reply with a different follow-up question.
- **Pakistani brands**: 55 Pakistani labels (Khaadi, Gul Ahmed, Maria B., Sapphire, Junaid Jamshed, Outfitters, Limelight, Asim Jofa, HSY, Borjan, Stylo...) plus ~170 more global brands in the directory (228 total).
- **Curated catalogue** (`server/data/pieces.js`): 210 pieces across Pakistani and global brands, each tagged with archetypes. **These are illustrative:** names are typical of each brand's range but prices are rough estimates and there are no photos. They're marked "Curated" / "≈" in the app.
- **Email**: verification code on sign-up, password reset by code, and a "password changed" notice, via Resend or any SMTP server (see `.env.example`).
- **Playful theme**: new palette (aubergine, cream, hot pink, sun yellow, lime, sky, lilac), Fraunces headline font, springy buttons, draggable stickers.

## Run it (Windows PowerShell)

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned   # once, if npm is blocked
npm install
npm run dev
```

`npm run dev` starts the API (http://localhost:8787) and the site (http://localhost:5173, opens automatically).
Needs Node 18+ and internet access (for the live data and fonts).

### Production locally

```powershell
npm run build
npm start        # serves the site AND the API on http://localhost:8787
```

## Optional keys (copy `.env.example` to `.env`)

| Variable | What it enables |
|---|---|
| `ANTHROPIC_API_KEY` | AI stylist answered by Claude (`ANTHROPIC_MODEL` to change the model) |
| `OPENAI_API_KEY` | AI stylist answered by OpenAI instead |
| `PEXELS_API_KEY` | Editorial fashion photography in the hero (free at pexels.com/api) |
| `DATABASE_URL` | Neon Postgres connection for persistent accounts on Vercel |
| `JWT_SECRET` | Fixed signing secret (auto-generated and stored if empty) |
| `RESEND_API_KEY` + `MAIL_FROM` | Real verification / reset emails through Resend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Real emails through any SMTP server (Gmail App Password works) |

Without AI or photo keys, the built-in stylist and sample catalogue photos still work. A generative model needs a provider API key.

## Catalogue and AI limits

No free public API exposes every brand's current products, stock, and prices. DummyJSON and FakeStore are
demonstration feeds; the Atelier catalogue also includes illustrative style references. Names, brands,
prices, and availability are not verified retailer data. Current retailer listings require approved retailer
or affiliate feeds and permission to use their product photos.

The no-key stylist is a built-in rule-based assistant that recommends from the catalogue. A generative
Claude or OpenAI model needs the matching API key. Pexels editorial photography also needs a free API key;
without it, the site uses sample catalogue photos and brand favicons.

## Deploy on Vercel

The included `vercel.json` builds the React site and routes `/api/*` to the Node API:

1. Put this project in a GitHub repository and import it into Vercel.
2. Connect a Neon Postgres database to the Vercel project and make its connection string available as
   `DATABASE_URL` (also accepts `POSTGRES_URL` or `NEON_DATABASE_URL`). The server creates its tables
   automatically. Keep the database URL private.
3. Set `SITE_URL` to the production site URL when using a custom domain. Vercel deployment URLs are
   allowed automatically.
4. Deploy and check `/api/health` to see which storage and stylist modes are active.

Neon is required for accounts to persist across Vercel function instances. Without it, the temporary
function filesystem is used and guest accounts, wardrobes, and chat history can disappear. Local
development continues to use the JSON database in `server/storage`.

## Project map

```
server/
  index.js            all API routes + static hosting of the built site
  ai.js               stylist: Claude / OpenAI / built-in rules, product picking
  state.js            validates what the client may save
  data/brands.js      the global + Pakistani brand directory
  providers/index.js  catalogue aggregation, filtering, tiers  <- add real feeds here
  providers/dummyjson.js, fakestore.js, pexels.js
  providers/world.js  FX rates, geolocation, city search, weather
  lib/db.js           local JSON database + Vercel Neon Postgres adapter
  lib/auth.js         signed tokens + scrypt password hashing (no dependencies)
src/
  store.jsx           global state, auto-save, location/currency/weather logic
  pages/              Home, Shop, Brands, Wardrobe, Quiz, About, Account
  components/         Nav, ChatDrawer, ProductCard/Modal, CurrencyDialog, motion helpers
  styles.css          the whole design system
```

## API

`GET /api/catalogue` · `/api/brands` · `/api/rates` · `/api/weather` · `/api/geo/{ip,context,search}` ·
`/api/editorial` · `/api/stats` · `/api/archetypes` · `POST /api/quiz/{next,finish}` · `POST /api/auth/{guest,register,login,verify,resend,forgot,reset}` · `GET/PUT/DELETE /api/me` ·
`GET /api/me/export` · `POST /api/chat` · `GET/DELETE /api/chat/history`

## Production checklist

- Connect Neon Postgres for persistent accounts on Vercel and set `DATABASE_URL` in Vercel's environment settings.
- Serve over HTTPS, set `JWT_SECRET`, and set `SITE_URL` / `ALLOWED_ORIGINS` for custom domains.
- Set `NODE_ENV=production` so one-time codes are never returned in API responses; configure Resend or SMTP for real verification and reset emails.
- Respect the terms of any API you add; never scrape brand sites without permission.

## v4 changes
- Soft pastel theme + Lusion-style motion (`src/soft.css`, `src/components/fx.jsx`): floating blobs, cursor follower, intro curtain, blur-in reveals, page transitions.
- Every brand now has 10-12 pieces (`server/data/generated.js`); illustrative until a retail feed is plugged in.
- Chattier stylist (`server/ai.js`), with or without an API key.
- 3D studio: studio lighting, shadows, face, physical skin/cloth; anime picks (Gojo, Naruto, Luffy, Tanjiro, Goku, Levi).
- For a photoreal rig, drop `public/models/<gojo|naruto|...|archetype-id>.glb`; it replaces the procedural figure automatically. Use only models you have rights to.

## v5 changes (street edition)
- Theme swapped from soft pastel to streetwear: concrete + traffic orange, hard shadows, tape, spray splats (`src/street.css`, replaces `soft.css`). Fonts: Anton, Archivo, Permanent Marker.
- Scroll components in `src/components/street.jsx`: `Tape` (marquee that speeds up with your scroll), `ScrollWords` (words light up as you scroll), `PinnedRow` (vertical scroll drives a horizontal track), `PageHero` (a different opening scene per page), `Shout` (word grows into view).
- Home: sticky 250vh hero scrubbed by scroll (grayscale to colour, words fly apart, stamp pops in), manifesto, pinned horizontal "Pick your lane" row, then the 3D studio, rack, brands, stats, stylist, closing shout.
- Page scenes: Shop = THE DROP (tapes), Brands = THE WALL (draggable tags), Wardrobe = YOUR RACK (swaying hangers), About = THE MANUAL (zine + scroll words), Account = ID card, Quiz = tape + restyled.
- Intro counter + route wipe transitions. Not built or run in this environment (no network): run `npm install && npm run dev` and tell me anything that looks off.

## v6 changes (soft + fire)
- Palette softened to peach, blush, butter and lavender with a warm plum for dark blocks (`src/fire.css`, loaded last; `street.css` was converted from hard black borders and offset shadows to soft glows and round corners). Fonts: Fredoka (headlines), Nunito (body), Caveat (handwritten bits).
- Fire: `Embers` canvas (embers rise, burst from your cursor, pour out faster when you scroll fast), `FireBar` flames (grow with scroll on the Home hero and the closing "step out", rise with the loading counter, burn along the footer), flame-gradient text with a heat-shimmer SVG filter, flickering buttons, fire wipe between pages.
- Everything respects "reduce motion". If it feels heavy on a slow device, lower the particle caps in `Embers` (src/components/fx.jsx).
- Not built or run here (no network): `npm install && npm run dev`.

## v8 changes
- Fire effects removed (embers, flame bars, burning text, heat shimmer, flickering buttons). The soft peach palette, rounded fonts and all scroll animations stay.

## v9 changes (Webild style: Watch Maison + Web Agency)
- Dark luxury theme in `src/webild.css` (loaded last): glass surfaces, gold accent, pill nav. Every page inherits it through the shared variables.
- Home hero is a fixed full-screen 3D scene (`src/components/MaisonScene.jsx`, three.js): a polished knot with orbiting rings. Scroll drives its rotation, position and colour; the pointer adds parallax. It pauses off-screen and shows a still frame with reduced motion.
- Agency-style sections on Home: service grid and a lane case rail, plus the existing pinned lanes, 3D mannequin studio, stylist demo and brand marquees.
- Run: `npm install && npm run dev`.

## v11 changes (Home is a film)
- Home plays like a video: one pinned stage, one scroll timeline, six chapters (Intro, Pakistan, The world, Your lane, Stylist, Step out). Scroll plays it, the bottom scrubber seeks it, the play button auto-plays it (any scroll or key stops it).
- Liquid shader background (`src/components/Fluid.jsx`): domain-warped noise, bends around the pointer, changes colour per chapter. Film grain, vignette, intro counter, ring cursor, Lenis smooth scroll.
- Photos in chapters 1 and 2 come from `/api/editorial` (set PEXELS_API_KEY for editorial photos, otherwise live catalogue images).
- The floating 3D objects, 3D lane ring and tilt cards were removed. Other pages keep the light cobalt theme from `src/atelier3d.css`.
- Files: `src/pages/Home.jsx`, `src/film.css`, `src/components/Fluid.jsx`, `src/components/Cursor.jsx`, `src/lib/filmState.js`.
- Run: `npm install && npm run dev` (PowerShell: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` once, or use `npm.cmd`).

## v12 nav
- Minimal bar (`src/components/Nav.jsx`, `src/nav.css`): wordmark, live city/weather/currency line, Stylist, Menu. It shrinks to an "A." monogram after a little scroll and slides away going down, returning when you scroll up (Menu always stays). Blend-difference keeps it readable on the dark film and on light pages.
- Full-screen menu: numbered giant links, live location/weather/FX, stylist, account, currency, change location. Esc closes it.
- Fixes the old bug where the film layer covered the nav and swallowed clicks.
