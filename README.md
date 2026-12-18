# Dayleaf

[Open Dayleaf on Vercel](https://dayleaf-alpha.vercel.app) · [Original private app](https://dayleaf-personal-7x4.lovablecaramel128.chatgpt.site)

![Dayleaf landscape](./public/hills.jpg)

Dayleaf is a personal wellness journal for adults who cook Indian meals at home. Picking a dinner that uses what is in the kitchen, recording a portion and seeing what has already been eaten can take three separate tools. Here the weekly plan and the coach read the same journal.

## Using Dayleaf

On [Vercel](https://dayleaf-alpha.vercel.app), select **Create account** the first time you visit. Save your username and passphrase securely. Other devices can open your journal with the same sign-in. A new journal starts with empty logs, editable targets and suggested meals.

1. Open **Preferences** with the gear. Choose your diet and focus. Try adding “rice, chickpeas, spinach” to the pantry. Adjust the example targets to suit your situation.
2. In **Meal plan**, choose a day, open a recipe or use the swap control to select another dish for that day. Heart a favourite to influence upcoming plans.
3. In **Today**, use **Log meal** to select a dish, add a custom entry or try a photo. Confirm the portion and nutrient estimates. The plus controls also record water and activity. Tap an amount to review or correct it.
4. Check off habits, start a mindful minute and record mood, sleep and weight. Add personal routines through the pencil button.
5. Ask **Coach** “How am I doing today?”, “What’s for dinner?” or “आज कितना पानी पिया?” Then open **Progress** and pick a day to edit past entries.
6. The profile menu switches between up to eight profiles and exports the current profile as JSON. All profiles belong to the same account and are visible to its owner.

## 3D scenes

Dayleaf draws three small scenes with [three.js](https://threejs.org) through React Three Fiber and drei. They react to the journal rather than just decorating it.

- **Today hero** (`app/three/HeroScene.tsx`): low-poly hills, drifting leaves and a brass thali. Each of the four katoris fills as breakfast, lunch, snack or dinner is logged. Sparkles grow with completed habits. The view follows the pointer, and clicking the plate opens **Log meal**.
- **Mindful minute** (`app/three/BreathOrb.tsx`): a soft orb that swells for four seconds and settles for four, in step with the timer.
- **Progress** (`app/three/WeekBars.tsx`): the seven-day chart becomes glass columns. An orthographic camera keeps one world unit equal to one CSS pixel, so each bar sits exactly over its day button. Selecting a bar opens that day's journal.
- **Metric cards** lean toward the pointer with CSS 3D transforms (`app/tilt.ts`).

The scenes are loaded on demand, so three.js stays out of the first download. Lighting is built on the device from light panels, so no HDR files are fetched. Without WebGL, or if a scene fails, the flat design shows instead. With reduced motion requested, scenes render still. **3D scenes on/off** in the footer saves the choice on that device.

## Inspiration and research

[SuperLiving](https://superliving.ai/) focuses on coaching, food logging and wellness plans for Indian households. It announced a **$7 million Series A led by Lightspeed on 25 June 2026** according to [Business Standard](https://www.business-standard.com/companies/start-ups/health-tech-start-up-superliving-raises-7-million-led-by-lightspeed-126062500957_1.html). Its [pricing explanation](https://superlivingapp.com/blog/is-superliving-app-real-or-fake/) describes a free starting experience, a subscription and one-time courses.

Dayleaf is an independent implementation with original artwork and code. Its emphasis is on editable meals and private on-device matching. It does not connect to SuperLiving accounts or use their private APIs, assets or data. [Open Food Facts for mobile](https://github.com/openfoodfacts/smooth-app) is a related open-source project for looking up food products, distributed under Apache-2.0. Its code was not incorporated. The included [DM Sans font](https://github.com/google/fonts/tree/main/ofl/dmsans) is distributed under the [SIL Open Font License](public/DM-Sans-OFL.txt).

## Intelligence and limits

- **Meal ranking** in `app/model.ts` filters dishes by diet and ingredient text, rotates the daily menu and scores foods using pantry matches, preferences, favourites and recent meals. Explicit swaps take priority. Four example dishes do not constitute a prescribed daily diet.
- **Mira** in `app/coach.ts` uses local word and character trigram vectors, inverse document frequency and cosine similarity to identify common topics. It retrieves profile, plan, chat and journal context to fill English or Hindi response templates. On Vercel the signed-in user can also opt in to Gemini for a conversation. This shares the question and a journal summary with Google. The summary can include meal, sleep, mood, activity, weight and recent chat details. The local assistant remains available without a key. Recipe steps are in English. Browser voice support varies and the browser may process speech remotely.
- **Photo suggestions** use a centre-weighted colour histogram and nearest-neighbour search over 20 illustrated menu references. The browser alone processes the image. It proposes similar colours and cannot infer quantities, hidden ingredients or nutrients from pixels. Select or correct the dish and serving before saving. Lighting and mixed plates can yield poor matches.
- **Limits** include editable illustrative nutrition estimates, approximate ingredient filters, and a maximum of 50 saved exchanges per profile. Check actual food labels for allergens. Use a qualified clinician for individual health guidance. Background reading includes [ICMR-NIN Dietary Guidelines for Indians](https://www.nin.res.in/dietaryguidelines/pdfjs/locale/DGI07052024P.pdf), [WHO healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet) and [NHS breathing exercises](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/). The example catalogue is not a verified nutrient database.

## Development for the original private Sites app

For the production app, see [Vercel and MongoDB](#vercel-and-mongodb) below.

React 19 and TypeScript run with Vinext, with three.js for the 3D scenes, and a Cloudflare Worker. The server-side journal route checks the Sites identity, validates writes using Zod and stores a versioned JSON document per user in Cloudflare D1 with Drizzle. Conditional writes reject conflicting changes from other tabs. The client keeps unsaved changes in the open tab for retry. A save request is limited to 1.5 MB.

Use Node.js 22.13 or later and npm. From this directory, run the following commands for a fresh local database.

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_workable_stranger.sql
npm run dev
```

Open the local address printed by the dev server. The development sign-in uses a simulated account. Run the SQL migration only once per new local database. Repeat just `npm run dev` for subsequent sessions. Run `npx tsc --noEmit` to check types. Local records are separate from the private deployment.

## Vercel and MongoDB

[Open Dayleaf](https://dayleaf-alpha.vercel.app) and select **Create account**. Use a username, first name and passphrase of at least 15 characters. Store the passphrase securely because there is no email recovery. New users get one empty profile. No previous sample records or private Sites records are imported. Open the profile menu to sign out or permanently delete the account. Deletion requires the current passphrase.

The Vercel frontend in `web/` uses the shared React dashboard, three.js scenes and the same journal schema. The server functions are in `api/`. The Vercel build uses `npm run build:web` with output in `dist-web`. Run `npm ci` and then `MONGODB_URI=mongodb://127.0.0.1:27017/dayleaf npm run dev:web` for local development with MongoDB. The dev server only listens on loopback. Use a dedicated development database.

Set `MONGODB_URI` as a sensitive server environment variable on Vercel. The driver uses the database in the URI or defaults to `dayleaf`. To override it, set `MONGODB_DB`. Grant the application read/write and index creation privileges only for the intended database. Use `GEMINI_API_KEY` for optional coach responses. Keep all secrets out of the Vite client and Git.

- `dayleaf_members` holds a unique username, random salt, scrypt password hash, journal and revision. A conditional write prevents conflicting updates across tabs.
- `dayleaf_sessions` holds hashes of random session tokens. Browser cookies are HTTP-only and secure in production. Sign-out revokes the active session. Sessions expire after seven days.
- `dayleaf_limits` stores expiring counters to limit repeated authentication attempts and coach calls.

The original private Sites deployment uses its own sign-in and D1 storage. Vercel and Sites are independent. Future work includes passkey support, independent household logins and reviewed regional recipes.
