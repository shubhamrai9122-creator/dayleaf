# Dayleaf

**A wellness journal for Indian home cooks: a weekly meal plan, food and habit tracking, 3D scenes and an AI coach that answers in English or Hindi.**

[**Live app**](https://dayleaf-alpha.vercel.app) · [Source code](https://github.com/shubhamrai9122-creator/dayleaf) · [**Demo video**](https://www.youtube.com/watch?v=keMvUeEI19g)

Built by **Shubham Kumar** · [Portfolio](https://raishubham.tech) · [GitHub](https://github.com/shubhamrai9122-creator)

**Quick look without an account:** open the [live app](https://dayleaf-alpha.vercel.app) and choose **Try the demo, no account needed**. The demo journal stays in your browser and is cleared when you leave it.

![Dayleaf Today screen with the 3D thali](./docs/screenshots/today.jpg)

Built for **Assignment 8: AI-Powered Startup Replication Challenge**: research a recently funded startup, then build and deploy an original product inspired by it, with a meaningful AI feature.

| Requirement | Where it is met |
| --- | --- |
| Startup funded in the last 6 months | SuperLiving, $7M Series A, 25 June 2026 ([research](#research-superliving)) |
| Problem, audience and business model | [Research](#research-superliving) and [what Dayleaf does differently](#what-dayleaf-does-differently) |
| Related open-source technology | [Open-source ecosystem](#open-source-ecosystem) |
| Original working product | Own name, artwork, code and features; no SuperLiving assets, APIs or data |
| Meaningful AI feature | [AI features](#ai-features): Gemini coach on the user's own journal, local intent retrieval, photo-based dish suggestions |
| Deployed publicly | https://dayleaf-alpha.vercel.app (Vercel + MongoDB) |
| Source code on GitHub | This repository |
| YouTube video | [https://www.youtube.com/watch?v=keMvUeEI19g](https://www.youtube.com/watch?v=keMvUeEI19g) |

## The problem

Adults who cook Indian meals at home juggle three things: deciding what to cook with what is in the kitchen, recording what they actually ate, and getting advice that fits their own day. These usually live in three separate places: a recipe app, a calorie tracker that knows few Indian dishes, and generic advice that ignores both. Most trackers are also English-only.

**Who it is for:** adults in Indian households who cook at home, want simple targets for calories, protein, water and activity, and are comfortable in English or Hindi. It is for general wellness, not medical care.

## Research: SuperLiving

[SuperLiving](https://superliving.ai/) offers coaching, food logging and wellness plans for Indian households. It announced a **$7 million Series A led by Lightspeed on 25 June 2026**, according to [Business Standard](https://www.business-standard.com/companies/start-ups/health-tech-start-up-superliving-raises-7-million-led-by-lightspeed-126062500957_1.html).

- **Problem it targets:** everyday health habits and diet for Indian families, where generic Western nutrition apps fit poorly.
- **Audience:** Indian households seeking guided wellness and coaching.
- **Business model:** according to its [pricing explanation](https://superlivingapp.com/blog/is-superliving-app-real-or-fake/), a free starting experience, then a subscription, plus one-time paid courses.

## What Dayleaf does differently

Dayleaf is an independent implementation, not a copy. It shares no code, assets, APIs or data with SuperLiving. Its own choices:

- **One journal for everything.** The weekly meal plan, the food log, habits and the coach all read the same journal, so a suggestion can account for what was already eaten today.
- **Editable everything.** Meals, portions, nutrition estimates and targets can all be corrected by the user.
- **Bilingual coach.** Mira answers in English or Hindi, by typing or voice.
- **Private by default.** Photo matching runs in the browser, and sending anything to Gemini is opt-in.
- **3D interface** that reflects progress instead of only decorating it.

**Possible business model:** free journal, planner and local coach; a paid tier for the Gemini coach, reviewed regional recipe packs and guided courses. This follows SuperLiving's free-to-subscription path while keeping the core journal free.

## Features

1. **Today:** greeting, calorie, protein, water and activity cards, today's four meals, daily habits, a one-minute breathing exercise and a mood, sleep and weight check-in.
2. **Meal plan:** a seven-day menu ranked for the user's diet, pantry, favourites and recent meals. Swap any meal or open a recipe.
3. **Log meal:** pick a planned dish, search the catalogue, enter a custom meal or suggest a dish from a photo. Confirm portion and nutrition before saving.
4. **Coach (Mira):** ask “How am I doing today?”, “What’s for dinner?” or “आज कितना पानी पिया?”
5. **Progress:** last seven days of any metric, and an editable journal for any past day.
6. **Guest demo:** try everything without an account; the demo journal stays in the browser.
7. **Accounts:** sign up with a username and passphrase, use the same journal on other devices, keep up to eight profiles, export a profile as JSON, or delete the account.

### Screenshots

| Meal plan | Coach Mira with Gemini on |
| --- | --- |
| ![Seven-day meal plan and recipe library](./docs/screenshots/meal-plan.jpg) | ![Mira answering “What’s for dinner?” with Gemini](./docs/screenshots/coach-gemini.jpg) |

| Progress: 3D week bars | Phone |
| --- | --- |
| ![Last seven days as glass 3D columns](./docs/screenshots/progress.jpg) | <img src="./docs/screenshots/mobile.jpg" alt="Today screen on a phone" width="260"> |

### Using it

On the [live app](https://dayleaf-alpha.vercel.app), choose **Try the demo** to look around without signing up, or select **Create account**. Use a username, first name and a passphrase of at least 15 characters. Store the passphrase safely: there is no email recovery. Then:

1. Open **Preferences** with the gear. Choose a diet and focus, try adding “rice, chickpeas, spinach” to the pantry, and adjust the example targets.
2. In **Meal plan**, pick a day, open a recipe or swap a dish. Heart favourites to influence later plans.
3. In **Today**, use **Log meal** and watch the matching katori on the 3D thali fill. The plus buttons record water and activity.
4. Tick habits, start the mindful minute and save a check-in.
5. Ask **Coach** a question, then open **Progress** and select a day.

## AI features

- **Gemini coach** (`api/coach.ts`, `app/coach.ts`). After the user opts in, Mira sends the question and a compact plain-text summary of that user's journal (today's totals against targets, the planned menu, habits, check-in, the past week and recent chat) to Google Gemini through a server-side Vercel Function. Answers therefore refer to the user's real day, in English or Hindi. The API key stays on the server. Questions about symptoms, treatments or medical diets never leave the browser and get a fixed safety reply. If Gemini is busy or unavailable, Mira answers locally instead. The Gemini choice is remembered on the device, and every answer is labelled **Answered by Gemini** or **Local reply**. Guests in the demo can use Gemini too, with a per-address rate limit and a daily cap.
- **Local intent retrieval** (`app/coach.ts`). Without Gemini, Mira encodes questions as word and character-trigram vectors weighted by inverse document frequency, finds the closest topic by cosine similarity, and fills English or Hindi templates with profile, plan, chat and journal data.
- **Meal ranking** (`app/model.ts`). Dishes are filtered by diet and ingredients to avoid, then scored using pantry matches, focus (for example protein), favourites and recent meals, with daily rotation. Explicit swaps take priority.
- **Photo suggestions** (`app/coach.ts`). A centre-weighted colour histogram of the photo is compared with 20 illustrated dish references by nearest-neighbour search, entirely in the browser. It suggests dishes; the user confirms the dish and portion.

## 3D scenes

Built with [three.js](https://threejs.org) through React Three Fiber and drei. They react to the journal.

- **Today hero** (`app/three/HeroScene.tsx`): low-poly hills, drifting leaves and a brass thali. Each of the four katoris fills as breakfast, lunch, snack or dinner is logged, and sparkles grow with completed habits. The view follows the pointer, and clicking the plate opens **Log meal**.
- **Mindful minute** (`app/three/BreathOrb.tsx`): an orb that swells for four seconds and settles for four, in step with the timer.
- **Progress** (`app/three/WeekBars.tsx`): glass 3D columns. An orthographic camera keeps one world unit equal to one CSS pixel, so each bar sits exactly over its day button.
- **Metric cards** tilt toward the pointer with CSS 3D transforms (`app/tilt.ts`).

three.js loads only when a scene is shown. Lighting is generated on the device, so no HDR files are downloaded. Without WebGL, or if a scene fails, the flat design appears instead; with reduced motion requested, scenes stay still. **3D scenes on/off** in the footer saves the choice on that device.

## Architecture

```mermaid
flowchart LR
  B["Browser: React 19 dashboard + three.js scenes (web/)"] -->|"sign-in, journal reads and writes"| J["Vercel Function api/journal.ts"]
  B -->|"question + journal summary (opt-in)"| C["Vercel Function api/coach.ts"]
  J --> M[("MongoDB: members, sessions, limits")]
  C --> G["Google Gemini API"]
```

- **Frontend:** React 19 and TypeScript, built with Vite from `web/` into `dist-web`. The dashboard and 3D scenes live in `app/`.
- **Server:** Vercel Functions in `api/`, with database code in `server/mongo.ts`. Requests are validated with Zod.
- **Storage:** MongoDB.
  - `dayleaf_members` holds a unique username, random salt, scrypt passphrase hash, journal and revision. A conditional write stops two tabs from overwriting each other.
  - `dayleaf_sessions` holds hashes of random session tokens. Cookies are HTTP-only and secure in production. Sessions expire after seven days, and signing out revokes them.
  - `dayleaf_limits` holds expiring counters that limit repeated sign-in attempts and coach calls.
- **Secrets:** `MONGODB_URI` and `GEMINI_API_KEY` are server-only Vercel environment variables. Nothing secret is bundled into the browser or committed to Git.

## Built with AI tools

As the assignment allows, AI tools helped write and debug the code. ChatGPT's Sites builder produced the first version; its starter code has since been removed, and the app now runs only on Vercel. Claude Code added the 3D scenes, the Vercel deployment and the Gemini coach, and helped debug them. Google Gemini powers the coach at runtime. All features were reviewed, customised and tested in the browser.

## Open-source ecosystem

- [Open Food Facts for mobile](https://github.com/openfoodfacts/smooth-app) (Apache-2.0) is a related open-source project for looking up food products. It was studied as reference; its code was not incorporated.
- Dayleaf is built on open-source libraries including [React](https://react.dev), [three.js](https://threejs.org), [React Three Fiber](https://github.com/pmndrs/react-three-fiber) and [drei](https://github.com/pmndrs/drei), [Vite](https://vite.dev), [Zod](https://zod.dev), the [MongoDB Node.js driver](https://github.com/mongodb/node-mongodb-native) and [Lucide](https://lucide.dev) icons.
- The included [DM Sans font](https://github.com/google/fonts/tree/main/ofl/dmsans) is distributed under the [SIL Open Font License](public/DM-Sans-OFL.txt).

## Run it locally

Use Node.js 22.13 or later and a development MongoDB database.

```sh
npm ci
MONGODB_URI=mongodb://127.0.0.1:27017/dayleaf npm run dev
```

The dev server only listens on loopback. To try the Gemini coach locally, also set `GEMINI_API_KEY`. The guest demo works without a database.

```sh
npm test            # unit tests for the planner, journal and coach (Vitest)
npm run typecheck   # TypeScript
npm run build       # production build into dist-web
```

### Deploy to Vercel

The project's `vercel.json` runs `npm run build:web`, serves `dist-web`, sends unknown paths to the app, and runs the functions in `api/`. In the Vercel project, add `MONGODB_URI` (and optionally `GEMINI_API_KEY` and `MONGODB_DB`) as sensitive environment variables, then deploy with `npx vercel deploy --prod`. Give the database user read, write and index-creation rights on the intended database only.

## Limits and safety

- Nutrition values are editable illustrative estimates, not a verified nutrient database. Ingredient filters match written ingredients and are not an allergy safeguard; check real food labels.
- Photo suggestions compare colours only. They cannot see quantities, hidden ingredients or nutrients.
- Dayleaf is for general adult wellness. For individual health guidance, see a qualified clinician.
- Each profile keeps its last 50 coach exchanges. Voice input and playback depend on the browser, which may process speech remotely.
- Background reading: [ICMR-NIN Dietary Guidelines for Indians](https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI07052024P.pdf), [WHO healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet), [NHS breathing exercises](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/).

## Future work

Passkey sign-in, independent household logins, dietitian-reviewed regional recipes, evaluation against real meal photos, and guided exercise courses.

## License

[MIT](LICENSE) © 2026 Shubham Kumar
