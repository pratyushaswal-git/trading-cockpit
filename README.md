<div align="center">

<img src="public/og-cover.png" alt="Cockpit — Trade with discipline. Not impulse." width="100%" />

<h1>Cockpit</h1>

<p><strong>A Telegram Mini App that enforces trading discipline.</strong><br/>
Gate every trade behind your setup checklist. Log it in seconds. Review it on your cadence. See the mistakes that actually cost you money.</p>

<p>
  <a href="https://trading-cockpit-five.vercel.app/"><strong>Live →</strong></a> &nbsp;·&nbsp;
  <a href="https://t.me/cockpit_bot"><strong>Open the bot</strong></a> &nbsp;·&nbsp;
  <a href="./CLAUDE.md"><strong>Project spec</strong></a>
</p>

</div>

---

## Why Cockpit exists

Most discretionary traders already *know* their rules. The hard part is following them in the moment. Cockpit closes that gap with three habits:

1. **The Gate** — a checklist that stands between you and every entry. The server re-validates, so you can't fake your way past it. If you skip the gate anyway, the trade is logged as a rule-break — Cockpit would rather record an impulsive trade than miss it.
2. **Log in seconds** — instrument, direction, entry/SL/TP, setup tags. Planned R:R is computed live as you type. Save = optimistic insert + Telegram haptic, so logging doesn't break your flow.
3. **Review queue** — closed-but-unreviewed trades surface in the Review tab. Per trade: *Did you follow your plan?* → mistake tags → one-line lesson. Three weeks in, the Stats page surfaces which mistakes keep costing you R.

The output is a single headline metric — **Discipline Score** (recency-weighted % of trades that were both gate-passed and followed-plan) — plus win rate, expectancy, profit factor, equity curve, and breakdowns by instrument / setup / strategy.

## Stack

| Layer | Tool | Why |
|---|---|---|
| Framework | React 18 + Vite | Fast dev, tiny bundle — ideal for a Telegram webview |
| Language | TypeScript (strict) | End-to-end types, client ↔ server ↔ DB |
| Telegram | `@telegram-apps/sdk-react` | `initData`, theme, MainButton, BackButton, haptics |
| Styling | Tailwind CSS + CSS tokens | Locked gold-on-near-black design system |
| Data | TanStack Query + Zod | Caching, optimistic mutations, one schema shared client+server |
| API | Hono on Vercel Edge Functions | Tiny, typed router; runs at the edge |
| Database | Neon serverless Postgres | Scale-to-zero, free tier |
| ORM | Drizzle | TS-first, lightweight, infers shared types |
| Auth | Telegram `initData` (HMAC) + JWT | No passwords; Telegram vouches, server verifies |
| Bot | grammY | Webhook + `/start` + `/review` deep-link |
| Hosting | Vercel | One deploy for frontend + API |

## Repo layout

```
cockpit/
├── api/                       # Vercel Edge functions
│   ├── index.ts               # Hono app — auth, trades, stats, settings, share-summary
│   └── bot.ts                 # grammY webhook (/start, /review)
├── src/
│   ├── App.tsx                # Router + Telegram SDK boot + landing-vs-app gating
│   ├── lib/                   # telegram SDK wrapper, API client, formatters, toasts, share-card render
│   ├── server/                # Drizzle client/schema + initData verify + JWT + stats aggregation
│   ├── features/
│   │   ├── gate / log / trades / review / stats / settings / today  # In-app routes
│   │   └── landing/                                                  # Public landing page (no Telegram)
│   ├── components/            # UI primitives + Reticle / TelegramButton / PhoneFrame / SharePreview
│   └── styles/tokens.css      # Design tokens (gold-on-near-black, no theme variants)
├── shared/types.ts            # Zod schemas imported by both client and server
├── drizzle/                   # SQL migrations (numbered)
├── public/
│   ├── og-cover.{svg,png}     # Open Graph card
│   └── favicon.svg
├── scripts/build-og.mjs       # Re-rasterize OG cover when the SVG changes
└── CLAUDE.md                  # Detailed project spec (read this before coding)
```

## Quickstart

You'll need: **Node 20+**, **pnpm 11+**, a free **[Neon](https://neon.tech)** project, and a Telegram bot from **[@BotFather](https://t.me/BotFather)**.

```bash
# 1. Clone + install
git clone https://github.com/pratyushaswal-git/trading-cockpit.git
cd trading-cockpit
pnpm install

# 2. Set up env
cp .env.example .env
# Fill in DATABASE_URL (Neon pooled), TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET,
# JWT_SECRET (openssl rand -hex 32), VITE_APP_URL, VITE_TG_BOT_USERNAME.

# 3. Push schema to Neon
pnpm db:push

# 4. Run the dev server
pnpm dev    # → http://localhost:5173

# 5. Build for production
pnpm build  # tsc --noEmit + vite build → dist/
```

Outside Telegram (e.g. `localhost:5173` in Chrome) you'll see the public **landing page** — there's no Telegram `initData`, so the in-app routes don't mount. To exercise the Mini App locally, deploy and open via the bot's menu button.

## Deploy

### Vercel

1. Import the repo on Vercel (free Hobby plan is fine — non-commercial).
2. Add env vars in **Project Settings → Environment Variables** (mirror your `.env`, plus `TELEGRAM_BOT_USERNAME` for the share-summary caption).
3. Vercel auto-detects Vite. The `vercel.json` rewrite (`/api/(.*)` → `/api`) routes everything under `/api/*` to the Hono catch-all in `api/index.ts`.

### BotFather

In a chat with [@BotFather](https://t.me/BotFather):

1. **`/newbot`** → name + username → save the bot token.
2. **`/setdomain`** → enter your Vercel domain (e.g. `trading-cockpit-five.vercel.app`).
3. **`/newapp`** (or `/setmenubutton`) → set the Mini App title + URL.
4. **`/setdescription`** → blurb shown before the user taps Start.
5. **`/setabouttext`** → short bio on the bot's profile card.
6. **`/setuserpic`** → upload `brand/bot-avatar.png`.
7. Set the webhook (run once from your terminal):
   ```bash
   curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url":"https://<your-app>.vercel.app/api/bot","secret_token":"<TELEGRAM_WEBHOOK_SECRET>"}'
   ```

### Open Graph

Sharing the landing URL renders a branded preview card on Telegram / WhatsApp / Discord / X / LinkedIn. To refresh the OG cover after editing `public/og-cover.svg`:

```bash
node scripts/build-og.mjs
```

To force-recrawl after a deploy, paste the URL into Meta's [Sharing Debugger](https://developers.facebook.com/tools/debug/) and click **Scrape Again**.

## Architecture notes

- **API is the trust boundary** — no Supabase-style client RLS. Every DB query is scoped to the `user_id` resolved from the JWT. The client never sends a `user_id`.
- **`initData` is verified server-side on every auth** via HMAC-SHA256 (see `src/server/auth.ts`). Stale (>24h) or future-dated (>5m) payloads are rejected. The signature is verified *before* any field in `initData` is read.
- **Hono catch-all** — `api/index.ts` is the single Edge function for every `/api/*` route except `/api/bot`. A `vercel.json` rewrite (`/api/(.*) → /api`) makes the deep paths (e.g. `/api/trades/:id`) work; Vercel's filesystem-first match still handles `/api/bot` separately.
- **Share flow** — Stats page pre-renders the summary PNG via canvas on mount, then `POST /api/share-summary` forwards the bytes to Telegram's `sendPhoto`. The image lands in the user's chat with the bot, where Telegram's native Forward / Save-to-gallery actually works (`<a download>` and Web Share API are unreliable in Telegram's iOS WebView).
- **Design system is locked** in `src/styles/tokens.css`. Gold-on-near-black, monospace numerics for prices/R/%, Bricolage Grotesque + Instrument Sans + JetBrains Mono from Google Fonts. No theme variants.

## Scripts

| Command | Does |
|---|---|
| `pnpm dev` | Vite dev server with HMR on port 5173 |
| `pnpm build` | `tsc --noEmit` + production Vite build → `dist/` |
| `pnpm preview` | Serve the production build locally |
| `pnpm typecheck` | TypeScript check only |
| `pnpm db:generate` | Generate a new Drizzle migration from schema changes |
| `pnpm db:push` | Push the current schema directly to Neon (preferred for solo dev) |
| `pnpm db:migrate` | Apply pending SQL migrations from `drizzle/` |
| `node scripts/build-og.mjs` | Rasterize `public/og-cover.svg` → `public/og-cover.png` (1200×630) |

## Contributing

This is a single-operator product first; PRs aren't actively solicited. If you want to fork it, the spec in [`CLAUDE.md`](./CLAUDE.md) is exhaustive — read it end-to-end before writing code.

## Hire me

If you have an idea you want shipped (Telegram Mini App, full-stack web, AI-driven product), I take on contract work. **[View portfolio →](https://pratyush-software-portfolio.vercel.app/)**

## License

No license file; all rights reserved by the author. Open an issue if you have a use case in mind.
