# Mitopolis

**Your health, played as a city-builder.** Your sleep, your workouts, your plate and the hours you spend sitting still are read from Oura, Garmin and Foodvisor, and they quietly build a city. It grows from a hamlet into a glowing metropolis, or it sinks into smog.

![Mitopolis at night, by day, and logging a plate](docs/screenshot.png)

> **Status: personal proof of concept.** Mitopolis is built for my own use: one player, one set of devices (Oura, Garmin, Foodvisor), targets tuned to me, and a French interface. It is not a product, it is not open to other users, and it is not medical advice. The setup steps below document how my instance runs; a version others can use would come later, if at all.

## Why a city?

I already wear an Oura ring and a Garmin watch, and I log my meals in Foodvisor. The data was all there: sleep stages, heart-rate zones, VO2max, sedentary hours, protein and fibre. Yet none of it changed what I did on a Tuesday evening. Dashboards tell you what happened. They rarely make you *care*.

Mitopolis is built on one metaphor. Inside every cell, mitochondria are power plants that turn food and oxygen into energy. Treat the body well and the plants hum, the workers show up and the skyline rises. Skip sleep, sit for nine hours or have a few drinks, and a front of smog rolls in over the streets.

So the score is not a number on a chart but a place you want to come back to, and to see grow.

## A day in Mitopolis

- **7:30.** Oura reports a 7 h 40 night. Three workers report for duty, and a shield goes up over the city for the day.
- **12:45.** Forty minutes on the treadmill, mostly in zone 2, with a few minutes in zones 4 and 5. Garmin's real time-in-zone becomes **energy**. A strength session later adds **steel**.
- **13:30.** One screenshot of the Foodvisor journal. The numbers are read on the phone itself, you confirm them, and your plate turns into **bricks**: up to 10 a day for hitting protein and fibre and staying close to your carbs, fat and calorie targets.
- **18:00.** Nine hours sitting: the business district goes dark.
- **Evening.** You spend energy, bricks and steel on a new tower. Your workers finish the building site while you sleep.

Every level unlocks more of the map. Levels 5, 12 and 30 open the Town, the City and the Metropolis. Wonders are tied to real milestones: the **Great Reactor** at a VO2max of 41, the **Lighthouse of Sleep** after 30 nights of more than 7 hours.

## How your days become a city

| What you do | What the city gets |
|---|---|
| Zone 2, high intensity, steps | **Energy** (zones 2–3 count once, zones 4–5 count double) |
| A strength session | **Steel** (+2) |
| Your plate vs. your targets | **Bricks** (up to 10 a day, see below) |
| A night ≥ 7 h 30 / ≥ 6 h 30 / shorter | **3 / 2 / 1 workers**, plus a shield at ≥ 7 h 30 |
| Alcohol, a night < 6 h 30, more than 9 h sitting | **Smog** |

Each week is rated **Rest, Light, Maintaining, Building or Overreaching** against your own baseline, the way Oura's Cardio Effort does.

**The plate score.** Protein (3 bricks) and fibre (3) reward reaching the target. Carbs (2), fat (1) and calories (1) reward staying within ±15 % of it, and the reward fades to zero at ±50 %, whether you are over or under. Eating less never earns more. The default targets come from Foodvisor and can be overridden (see below).

## Where the data comes from

- **Oura** (OAuth): sleep, HRV, resting heart rate, sedentary time, inactivity alerts, steps, workouts, alcohol tags, VO2max.
- **Garmin** (personal API key): workouts with real time in each heart-rate zone, and daily VO2max.
- **Foodvisor**, two ways:
  - **Screenshot** of the daily journal: the four rings (fat, protein, carbs, fibre) and the calories eaten are read by OCR in the browser. The image never leaves the phone. A confirmation form lets you fix anything before saving, and the same form works for manual entry.
  - **Full CSV export**, imported from time to time. Each meal is keyed by date and meal type, so re-importing the full history only adds new meals, updates edited ones and removes deleted ones. For the days it covers, the export takes precedence over screenshots.

Oura is the source of truth for sleep and sedentary time, Garmin for workouts and VO2max. When both log the same session, the Garmin version is kept.

## Privacy

This is a single-user app behind a password. Health data lives in your own Upstash Redis database. Meal screenshots are read on the device and are never uploaded. The game engine is deterministic: nothing is sent to an AI model. That also matters under Oura's developer agreement (June 2026), which restricts AI processing of Oura data.

## Run it

### Deploy (Vercel)

1. Import this repository into Vercel (or run `npx vercel` from the project folder).
2. In the Vercel project, open **Storage > Marketplace > Upstash > Redis** and connect it. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Set the environment variables listed in `.env.example`. At minimum:
   - `APP_PASSWORD`, your access code;
   - `SESSION_SECRET`, a random string (`openssl rand -hex 32`);
   - `PROFILE_BIRTH_YEAR`.
4. Deploy. On your phone, open the address and choose **Share > Add to Home Screen**. This works in Safari and in Chrome on iOS 16.4 and later. Mitopolis then opens full screen, like an app.

### Connect Oura

1. Create an application at https://cloud.ouraring.com/oauth/applications. Mark the `daily`, `personal`, `heartrate`, `workout` and `tag` scopes as *Required*.
2. Set the redirect URI to `https://<your-vercel-address>/api/oura/callback`.
3. Add `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` and `OURA_REDIRECT_URI` in Vercel, then redeploy.
4. In the app, go to **Réglages > Connecter Oura** and sign in with **the account your ring is paired to**. The first sync pulls 90 days.

The API only returns data for an active Oura membership on Gen3 and Ring 4. The sync log in Settings shows the granted scopes, the connected account and a raw test call, which makes an empty sync easy to diagnose.

### Connect Garmin

1. In Garmin Connect on the web, go to **Settings > Personal API Key > Create Key**. Choose a one-year expiry, and copy the key straight away: it is shown only once.
2. Add it in Vercel as `GARMIN_API_KEY` (type *Secret*), then redeploy.
3. Sync. The first pass pulls 90 days of activities.

The app uses the paths from Garmin's official client (`garmin/connect-personal-api-python`): the activity list and the daily VO2max. The 24-hour token is cached, and requests are retried when Garmin is slow (5xx errors). Garmin only computes VO2max from outdoor runs with GPS.

### Nutrition targets

The defaults are 1,800 kcal, 100 g protein, 205 g carbs, 61 g fat and 27 g fibre. To change them without touching the code, set `TARGET_KCAL`, `TARGET_PROTEIN_G`, `TARGET_CARBS_G`, `TARGET_FAT_G` and `TARGET_FIBER_G` in Vercel.

## Develop

```bash
npm install
cp .env.example .env.local   # at least APP_PASSWORD and SESSION_SECRET
npm run dev                  # http://localhost:3000, demo mode without Redis
npm test                     # game engine, sources, Foodvisor import and OCR parsing
```

Without Oura, Garmin or any meal data, the app runs on a deterministic simulated history. Set `DEMO_DAYS=400` to see the city at the Metropolis stage.

The OCR engine (Tesseract compiled to WebAssembly) is copied from `node_modules` into `public/ocr` at build time (`scripts/copy-ocr.mjs`). The app serves it itself: no third-party CDN is involved.

## Project structure

- `lib/sources/`: Oura, Garmin and Foodvisor clients, normalisation into days, and merging rules between sources.
- `lib/ocr/`: reading a Foodvisor screenshot (`foodvisor-parse.ts` is pure and tested; `foodvisor-read.ts` runs in the browser).
- `lib/game/`: game rules and plate score (`engine.ts`), eras, buildings and targets (`catalog.ts`), demo data.
- `lib/render/world.ts`: the isometric SVG renderer, ported from the design canvas.
- `components/`: the game screen (`CityApp.tsx`) and the city scene (`CityScene.tsx`).
- `app/api/`: login, Oura OAuth, sync, building, meal import and daily plate.


## What's next

- Snap a photo of a meal and have it analysed, for days without Foodvisor.
- A home-screen widget with live stats: level, resources, smog.
- More wonders tied to real measures, and a richer late game for the Metropolis.

## License

[MIT](LICENSE). Use it, fork it, build your own city. The health data stays yours: none of it is in this repository.
