# InnoMetrics · Mission Control

A local dashboard that runs InnoMetrics like a game. It's a pixel-art space station where every room is one part of the business. Click a room to open its dashboard.

It runs only on your own computer. Your data lives in one file, `data/mission.db`, and never goes into git.

---

## 1. Start it

You need **Node.js 22.13 or newer** (any current version is fine) (download the LTS version from nodejs.org).

**Easiest:** double-click **`START-WINDOWS.bat`** (Windows) or **`START-MAC.command`** (Mac) in this folder. The first time it installs everything (1–2 minutes), then opens the browser by itself. Keep the black window open while you use the app.

**Or from a terminal:**

```bash
cd mission-control
npm install          # first time only
npm run dev
```

Then open **http://localhost:5173**.

The first time, the station is filled with **demo data** so every room looks alive. Demo rows are labelled `DEMO`. When you're ready for real numbers, open **⛁ Data dock → Clear demo data**. It only deletes demo rows, never your own.

Stop it with `Ctrl + C` in the terminal.

> `npm run start` builds an optimised version and serves everything from http://localhost:8787. Use it if you want to leave it running all day.

---

## Approve from your phone (Telegram) while you sleep

1. **⛁ Data dock → Telegram**: create a new bot with **@BotFather** (`/newbot`), paste its token, and press **Connect**.
2. Open the pairing link it shows on your phone and tap **Start**. Only that chat can use the bot.
3. From then on every new draft arrives in Telegram with **✅ Approve** and **↺ Revise** buttons. After Revise, write a short note (or tap Skip) and the agent sends a new version.
4. Bot commands: `/status` (today's numbers), `/pending` (everything waiting), `/run` (run the crew now).

The agents run early in the morning (06:00–06:40, see `agents` in `mission.config.ts`), and a summary arrives at 08:30. Messages sent during quiet hours (23:00–08:30) arrive without a sound.

**The computer has to be on** for this to work, because the app runs on it. Double-click **`INSTALL-AUTOSTART-WINDOWS.bat`** once: Mission Control then starts by itself when you log in, and it can also stop the computer from sleeping while plugged in. `REMOVE-AUTOSTART-WINDOWS.bat` undoes it. If the computer was asleep at 06:00, the crew runs as soon as it wakes up.

## Post to Instagram & TikTok

Posting goes through your existing **InnoMetrics posting bot** (the `social/` bot that already posts from the cloud), so posts go out even when this computer is off.

1. **⛁ Data dock → Posting bot**: paste the posting bot's token and chat id (the values of `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in the "InnoMetrics social" environment) and press **Connect**.
2. In the **Content Studio**, open a post and use **📤 Send to Instagram / TikTok**: pick the video (max 20 MB), the platforms, an optional preferred time and a caption idea.
3. Mission Control puts the video in the posting bot's chat and adds it to its queue. Within the hour the bot writes the final caption and time and asks you to **Approve** in its chat, as usual. Then it posts.
4. Mission Control checks the queue every 10 minutes: the post shows *approve it in the posting bot*, then *approved*, then *published* with the link, and moves to **posted** on the board.

Mission Control never reads the posting bot's messages (that stays the bot's job); it only adds to the queue, using the same pinned-file format and merge rules as the bot.

## Innometrics Radar in the Content Studio

The **📡 Radar** tab shows the week's post ideas from the Innometrics Radar dashboard (**+ Board** adds one as an idea)
and the Instagram stories made from the Radar ads you approved, with their time and result.
Both arrive through the posting bot: its hourly run copies them from the Radar, and Mission Control reads them every 10 minutes
(or press **Check now**). Approving an ad in the Radar is the OK: it goes up as a story at the next story slot.

## 2. The rooms

| Room | What you do there |
|---|---|
| **Revenue Bay** | Income per channel (Skroutz, Retail partners, B2B, Website), 30-day chart, all orders. Add an order or import a CSV. Change an order's status right in the table. |
| **Treasury** | Spend by category, monthly profit and margin, profit per product, the list of expenses. Add an expense, change its category, import a CSV. |
| **Warehouse** | Stock per SKU (model, colour, EAN), low-stock alerts, cost vs price and margin per unit, factory orders. Setting a factory order to **Arrived** adds its units to stock. |
| **Partner Lounge** | Mini-CRM: pipeline Lead → Contacted → Meeting → Proposal → Won/Lost, next follow-up date, notes. Follow-ups that are due show up here and in the ATTENTION box. |
| **Content Studio** | Instagram and TikTok posts: board (idea → filming → editing → scheduled → posted), calendar, and a performance log you fill in from the apps' insights. |
| **Factory / Approvals** | Everything the crew prepared. Each item has **Approve** and **Request revision**, plus an optional note. |
| **Analytics** | Best sellers, channel mix, month-over-month growth, average order value, and the Analyst's weekly summary. |
| **Chill / Bar** | Coming soon. |

The **top bar** always shows revenue and spend this month, net profit, orders today, low-stock SKUs, pending approvals and follow-ups due. Click any number to jump to its room.

### How the numbers work
- Prices are entered **including VAT** (24%, set in the config).
- **Order profit** = price without VAT − Skroutz fee (Skroutz orders only) − product cost − shipping we paid.
- **Product cost** = the average landed cost from your stock purchases (or the SKU's cost if there are none yet).
- **Net profit** = order profit − operating spend. *Stock purchases* are not operating spend: they count as product cost when the units are sold.
- **Stock** = purchases + corrections − units in orders (cancelled and returned orders don't count).

---

## 3. The crew (agents)

| Agent | Room | What it prepares |
|---|---|---|
| Treasurer | Treasury | A category for each new expense; flags amounts far above normal and possible duplicates |
| Quartermaster | Warehouse | A reorder when a SKU drops below its threshold, sized to cover 60 days of sales |
| Diplomat | Partner Lounge | A short follow-up email (in first person, "I") for every partner whose follow-up is due |
| Storyteller | Content Studio | 3 smartglasses post ideas a week, based on what's selling |
| Prospector | Revenue Bay | Every morning, Greek intro emails (first person) to up to 5 companies about corporate gifts with the W610. Companies come from the Partner Lounge (type Corporate, stage Lead); import a list with *Import companies*. Approve moves the company to Contacted and the Diplomat follows up 5 days later. |
| Analyst | Analytics | A short weekly summary of the numbers |

**Nothing is ever sent, posted or ordered automatically.** Agents only write to the Approvals queue. Approving only changes things inside this app:

- **Email**: logs it on the partner and moves the next follow-up a week ahead. Then use **Open in my mail app** to send it yourself.
- **Reorder**: adds a *draft* factory order to the Warehouse. You still place it with the factory.
- **Post idea**: adds it to the Content Studio as an idea.
- **Expense category / check**: saves the category, or marks the expense as checked.

**Decline** drops a draft: nothing happens and the agent won't suggest it again. **Request revision** sends a draft back. The agent makes a new version (v2) right away and shows your note.

Agents run on their own schedule while the app is open (see `agents` in `mission.config.ts`). You can also press **▶ run** next to any crew member, or **Run all agents now** in Approvals.

---

## 4. Importing data

Open **⛁ Data dock** (top right) or use the **Import CSV** buttons in each room.

1. Click **template** next to Orders, Expenses or Inventory to download an example file.
2. Fill it in with Excel or Google Sheets and save it as **CSV**.
3. Click **Import** and pick the file.

| File | Columns | Notes |
|---|---|---|
| Orders | `order_number, date, channel, customer, sku, qty, unit_price, status, shipping_cost` | One row per product. Rows with the same `order_number` become one order. Importing the same order again updates it instead of duplicating it. `channel` is skroutz / retail / b2b / website. |
| Expenses | `date, supplier, description, amount, category` | `category` can be empty: the Treasurer suggests one. |
| Inventory | `sku, model, color, category, ean, unit_cost, price, wholesale_price, stock, low_stock_threshold` | Creates or updates SKUs. If you fill in `stock`, the app records a stock count so the number matches. |

Both date styles work (`2026-11-30` or `30/11/2026`), and both number styles (`1234.50` or `1.234,50 €`). Rows the app can't read are listed with the reason.

**From the old Control Center (`dashboard/`):** go to *Settings → Export backup* there, then *Data dock → Import backup* here, or run:

```bash
npm run import:backup -- path/to/backup.json
```

This brings in products, stock, shipments, orders, expenses, partners (with notes) and content. Running it again updates the same rows instead of duplicating them.

---

## 5. Settings

`focusModels` (default `["W610"]`) limits the agents that talk about products (Prospector, Quartermaster, Storyteller) to those models. Make it `[]` to cover every product.


Everything you might want to change is in **`mission.config.ts`**: VAT, Skroutz commission, channels, expense categories (and the keywords the Treasurer uses), low-stock threshold, reorder rules, partner stages, agent schedules, colours, your email signature.

Keys for integrations go in **`.env.local`**. Copy `.env.example` to `.env.local` and fill in only what you use. `.env.local` is ignored by git.

---

## 6. Adding things

### A new room
1. Create `src/rooms/MyRoom.tsx` (copy `ChillBar.tsx` as a starting point).
2. Add it to `ROOM_VIEWS` in `src/App.tsx`.
3. Add an entry to `ROOMS` in `src/station/rooms.tsx`: name, colour, position on the 4 × 3 grid (`area`), phone order, and decoration.
4. If it needs data, add a `GET` route in `server/api/routes.ts` and load it with `useApi("/your-route")`.

### A new agent
1. Create `server/agents/myagent.ts` (copy `analyst.ts`). `run()` gets a snapshot of all data and returns drafts. Give each draft a unique `dedupeKey`, so the same suggestion isn't made twice.
2. Add it to `AGENTS` in `server/agents/index.ts`.
3. Give it a schedule under `agents` in `mission.config.ts`.
4. If Approve should *do* something, add a `case` for its `kind` in `server/agents/actions.ts`.

It appears in the CREW sidebar automatically. To put it in a room, set `room` to the room id and `agent` on that room.

### A real integration
Each service is one file in `server/adapters/` (Skroutz orders, Gmail drafts, Instagram and TikTok stats). They're stubs with a `TODO` showing where the API call goes and what shape to return. Add the key to `.env.local`, fill in the function, and the **Sync** button in the Data dock comes alive. Skroutz orders go through the same importer as the CSV, so SKU matching and de-duplication come for free.

### Art
All pixel art is drawn as text (one character = one pixel; a lowercase letter is the same colour in shadow; outlines are added automatically):
- **Crew:** `src/station/characters.ts`. Each agent is built from a hair style, an outfit, accessories and a prop, with its own colours in `LOOKS`. There are 4 walking frames, 2 typing frames and 2 idle frames.
- **Furniture and props:** `src/station/sprites.ts`.
- **Where things stand in each room:** `src/station/rooms.tsx` (`wall` and `floor`).

Open **http://localhost:5173/#/gallery** to see every character and prop up close while you edit them.

### Database changes
Edit `server/db/schema.ts`, run `npm run db:generate`, and restart. The change is applied automatically.

---

## Folder map

```
mission.config.ts      all settings
server/
  index.ts             starts the API (port 8787) and the agent scheduler
  db/                  schema, migrations, demo data
  api/routes.ts        every endpoint the rooms use
  agents/              the crew + what Approve does (actions.ts)
  adapters/            one file per integration
  lib/                 business maths (metrics.ts), CSV/backup import
src/
  station/             station map, room layout, sprites
  shell/               top bar, CREW + ATTENTION sidebar, Data dock
  rooms/               one dashboard per room
data/mission.db        your data (not in git; back it up by copying this file)
```

**Backups:** stop the app and copy `data/mission.db` somewhere safe. To restore, put it back.
