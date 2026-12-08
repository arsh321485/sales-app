# customerchi.com — User flows

How the system works from each person’s point of view. Open **http://localhost:3000** after `npm run dev`.

---

## Roles at a glance

| Who | What they do |
|---|---|
| **Visitor** | Reads the landing page, applies to sell, or requests a business walkthrough |
| **Seller** | Verifies, trains, checks in, works the 4-step cycle, earns per deliverable |
| **Product admin** | Goals, campaigns, KYU review, approve deliverables, payouts for their products |
| **Super admin** | Everything: products, sellers, KYU, payouts, integrations, prospect data |

---

## 1. Visitor — Landing page

1. Open `/`
2. Toggle **For businesses** / **For sellers**
3. Explore Platform, How it works, Become a seller, FAQ
4. Either:
   - **Apply to sell** → signup flow (below)
   - **Sign in** → `/login`
   - **Request a walkthrough** (business contact form on the landing page)

---

## 2. Seller — Join and unlock the workspace

Exact path a new seller follows.

### Step 1 — Create account (`/signup`)

1. Enter full name, email, mobile, country, password  
2. Choose verification by **Email** or **SMS**  
3. Click **Continue**

### Step 2 — Verify (`/signup/verify`)

1. Enter the 6-digit code  
   - In development the code is shown on screen as **Dev code**  
2. Click **Verify and continue**  
3. Or **Resend code** / change email or number

### Step 3 — Choose products (`/signup/products`)

1. Select one or more products (e.g. vaptfix.ai)  
2. For each product, select the **countries** you will sell in  
3. Click **Start training**

### Step 4 — Training (`/training`)

1. Complete modules 1–5 for each product (**Complete next module**)  
2. Take the **Certification quiz** (pass mark **4 of 5**)  
3. Optionally start **Know your user** from Account while training  
4. When certified, workspace unlocks

### Step 5 — Check in (`/check-in`)

1. Every work day, open check-in  
2. See greeting, date, live clock  
3. Click **Check in**  
4. App opens **Today** — working time is recorded until you **Check out**

Without check-in, seller workspace pages stay gated.

---

## 3. Seller — A normal working day

Top bar always shows: **Prospects this week**, worked / not started, check-in time, **Check out**.

### Today (`/today`)

- My calls today (Zoom discovery / demos)  
- Today’s plan — tasks your product admin assigned (or active day goals), with **live** progress  
- This week’s goals — from admin week targets, counted from real activity  
- Earnings this week (approved may be on hold until KYU is verified)

### Work (`/work`) — 4-step cycle

Prospect list (or Clients). Open a company (e.g. Halden Freight).

| Step | What the seller does |
|---|---|
| **1 · Prospecting** | Confirm LinkedIn, pick people, add **corporate email** → product pack goes out via **Sendy** |
| **2 · Discovery** | **Book Zoom call**, hold it, write notes within 1 hour (late notes = red flag) |
| **3 · Demo** | Book / hold demo, send recap |
| **4 · Proposal** | Send tracked sign-up link; when the buyer signs up, sale is credited |

Free-mail domains (Gmail, etc.) are rejected. Only corporate emails are accepted.

### Calendar (`/calendar`)

Scheduled discovery calls and demos with join links.

### Products (`/products`)

Selling kit and campaign status for products you are certified on.

### Social (`/social`)

Engagers / demo requests; add qualified ones into Work.

### Earnings (`/earnings`)

Deliverables and amounts:

- **In review** → admin decides  
- **Approved** → payable when KYU is **verified**  
- **On hold (KYU)** → waiting for identity checks  
- **Paid** → included in a payout batch  
- **Rejected** → not paid  

Rate card (example USD): discovery $40 · demo $120 · signup $150 · adoption $60 · renewal $100.

### Account (`/account`)

Profile + **Know your user**:

1. Bank account name + IBAN  
2. ID / address / bank letter URLs  
3. Optional Stripe Connect id  
4. **Submit KYU** → vendor (Persona/Sumsub) if configured, otherwise manual admin review  
5. Payouts only after status is **verified**

### Training (`/training`)

Keep learning or certify more products.

---

## 4. Product admin

Sign in with a Product Admin (or Super Admin) account → `/admin/overview`.

| Screen | Purpose |
|---|---|
| **Overview** | Sellers checked in, KYU queue, approve/reject deliverables |
| **Day plans** | Assign concrete tasks to a **specific seller** for a date (optional prospect) |
| **Goals** | Day/week metric targets for all sellers or one seller; live progress on Today |
| **Campaigns** | Active / Paused / Done campaigns per product |
| **Users** | Create sellers / product admins, products, Lead ID prefixes |
| **Know your user** | Verify or request action on seller identity packs |
| **Payouts** | Run payout batch (Stripe / Wise / manual Mark paid) |
| **Integrations** | Status of Sendy, Zoom, KYU, payouts |
| **LinkedIn** | Super-only: research filters, CSV/paste intake + GPT scoring, connection status tracker + dashboard (`/admin/linkedin`) |

**Assign today’s work to a seller**

1. Open **Day plans** (`/admin/tasks`)  
2. Pick seller + date  
3. Add tasks (title, cycle step, optional metric target, optional prospect)  
4. Or set **Goals** with period = day, then **Fill from day goals**  
5. Seller checks in → sees the plan on **Today** with real counts

**Approve deliverable flow**

1. Seller completes a paid step → deliverable appears **in review**  
2. Admin **Approves** or **Rejects**  
3. If approved but KYU not verified → status becomes **on hold (KYU)**  
4. When KYU is verified, held items become **approved** again  
5. Admin runs **Pay approved now** on Payouts

---

## 5. Super admin

`/super` — counts for products, sellers, KYU queue, open deliverables, then links to:

- Admin Overview / Payouts / KYU / Integrations / Goals / Campaigns / Users  
- Prospect research (`/research`)  
- Import prospects (`/import`)

Typical first setup:

1. Sign in as Super Admin  
2. Ensure products exist (slugs like `vaptfix.ai`)  
3. Assign product admins if needed  
4. Configure integrations in `.env` (see below)  
5. Import or seed weekly prospects and assign sellers  

---

## 6. End-to-end story (one prospect)

1. Research / import adds **Halden Freight** for the seller’s product  
2. Monday: seller checks in → sees prospect on **Work**  
3. Step 1: adds `sara@haldenfreight.example` → Sendy sends product pack  
4. Step 2: books Zoom discovery → call appears on **Today** / **Calendar**  
5. After call: notes within 1 hour → discovery deliverable submitted  
6. Admin approves; if KYU incomplete, payout is held  
7. Seller finishes KYU → admin verifies  
8. Admin runs payout batch → seller sees **Paid** on Earnings  

---

## 7. Integrations (optional — fill `.env`)

| Service | When it runs |
|---|---|
| **OpenAI** | Company AI research + LinkedIn people scoring (`OPENAI_API_KEY`, optional `OPENAI_MODEL`) |
| **LinkedIn enrich** | Find missing LinkedIn URLs via Serper/Brave/DuckDuckGo; emails via Hunter (`SERPER_API_KEY`, `HUNTER_API_KEY`) |
| **Sendy** | Seller adds corporate email on Work |
| **Zoom** | Seller books discovery/demo on Work |
| **Persona / Sumsub** | Seller submits KYU; webhook updates status |
| **Stripe / Wise** | Admin runs payout batch |

Without keys, the UI still works: Sendy/Zoom show warnings or fallbacks; KYU and payouts use manual admin actions.

Copy variables from `.env.example`.

---

## 8. Quick start

```bash
npm install
npm run dev
```

- App: **http://localhost:3000**  
- Seller path: Landing → Apply to sell → verify → products → train → check in → Work  

### Demo logins (local / handoff)

Reset admin accounts anytime with:

```bash
node scripts/seed-demo-accounts.mjs
node scripts/backfill-training-content.mjs
# optional: remove old demo sellers
node scripts/cleanup-demo-sellers.mjs
```

| Role | Email | Password | URL (after your Vercel domain) |
|---|---|---|---|
| **Super Admin** | `admin@company.com` | `Admin@12345` | `/login` → `/super` |
| **Product Admin** | `productadmin@company.com` | `Admin@12345` | `/login` → `/admin/overview` |
| **Seller** | *(no demo account)* | — | `/signup` → verify → products → train → check-in |

Direct links (replace with your host):

- Super: `https://YOUR-APP.vercel.app/super`
- Product admin: `https://YOUR-APP.vercel.app/admin/overview`
- New seller: `https://YOUR-APP.vercel.app/signup`
- Sign-in: `https://YOUR-APP.vercel.app/login`

**Social / Buffer:** Admin → **Social** — set `BUFFER_API_KEY`, sync posts, or add engagers manually / via Zapier `POST /api/integrations/buffer/ingest` (auth with `CRON_SECRET`). Buffer API does not return individual commenters; Zapier or manual add fills the seller Social queue. KYU can stay manual.

**Never commit `.env`** (API keys, DB URL). Copy from `.env.example`.
