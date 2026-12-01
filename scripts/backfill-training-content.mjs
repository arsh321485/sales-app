import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MODULES = [
  { order: 1, slug: "basics", title: "Product basics" },
  { order: 2, slug: "who-buys", title: "Who buys it" },
  { order: 3, slug: "pitch", title: "The pitch" },
  { order: 4, slug: "demo", title: "Running a demo" },
  { order: 5, slug: "objections", title: "Handling objections" },
  { order: 6, slug: "quiz", title: "Certification quiz" },
];

function bodyFor(slug, product) {
  const brand = product.slug || product.name;
  const tag = product.tagline ? ` — ${product.tagline}` : "";
  switch (slug) {
    case "basics":
      return `## Product basics · ${brand}

${brand}${tag} is what you sell on customerchi.

### What you must know
- **Who we help** — organisations that need this product to reduce risk, save time, or meet a mandate.
- **What we sell** — a clear offer with a discovery call, demo, and paid signup path.
- **Your job** — work researched prospects through a 4-step cycle and get paid per deliverable.

### The 4-step cycle
1. **Prospecting** — confirm LinkedIn, pick people, send a corporate email (product pack via Sendy).
2. **Discovery** — book and hold a Zoom call; write notes within **1 hour**.
3. **Demo** — present the product; send a short recap.
4. **Proposal** — send the signup link; when they sign up, the sale is credited.

### Rates (USD, typical)
Discovery **$40** · Demo **$120** · Signup **$150** · Adoption **$60** · Renewal **$100**.

### Before you finish this module
Be able to explain in one sentence what ${brand} does and why a buyer would take a discovery call.`;
    case "who-buys":
      return `## Who buys it · ${brand}

### Buyer types
- **Security / IT / compliance** owners who feel the pain day to day.
- **Sponsors** (CISO, CTO, Head of Risk) who approve budget.
- **Operators** who will use the product after signup.

### Good fit signals
- Clear website and LinkedIn company page.
- Hiring or expanding in security, IT, or regulated markets.
- Mention of audits, regulators, vulnerabilities, or process gaps in public content.

### Bad fit (skip or park)
- Personal free-mail only (Gmail etc.) — **corporate email required**.
- No decision-maker path after 2–3 touches.
- Company clearly out of your assigned countries.

### Research you already get
Prospects arrive with organisation context, why they may need ${brand}, and often a mandate / compliance hint. Read that before outreach.`;
    case "pitch":
      return `## The pitch · ${brand}

### Structure (2 minutes)
1. **Context** — “I work with teams like yours on [problem ${brand} solves].”
2. **Problem** — one concrete risk or cost they recognise.
3. **Outcome** — what changes after they use ${brand}.
4. **Ask** — “Worth a 20-minute discovery to see if it fits?”

### Do
- Use their company name and a fact from research.
- Offer a clear next step (Zoom discovery).
- Keep email short; the product pack carries detail.

### Don’t
- Dump every feature in the first message.
- Invent regulator claims you cannot support.
- Push free-mail addresses.

### Example opener
“Hi [Name] — looking at [Company]’s [signal]. Teams in your space use ${brand} to [outcome]. Open to a short discovery call this week?”`;
    case "demo":
      return `## Running a demo · ${brand}

### Before
- Confirm attendees and timezone.
- Open Zoom link from the booking.
- Have 3 screens: problem → how ${brand} works → next step / signup.

### During (30–40 min)
1. Recap their discovery notes (prove you listened).
2. Show the path that matches **their** use case — not a generic tour.
3. Handle one objection live; park the rest.
4. Agree a clear next step (proposal / signup / follow-up date).

### After (within 1 hour)
- Send a short recap: what you showed, decisions, next step, signup link if ready.
- Log the demo deliverable in Work.
- Late notes create a **red flag** for managers.`;
    case "objections":
      return `## Handling objections · ${brand}

| Objection | Response direction |
|---|---|
| “No budget” | Reframe cost of inaction / audit risk; offer discovery with no commitment. |
| “We built something internal” | Ask what breaks at scale; position ${brand} as faster maintenance. |
| “Send a deck” | Send pack **and** book a 15-min call to walk the relevant part. |
| “Bad timing” | Agree a date; set a follow-up task the same day. |
| “Need legal / security review” | Welcome it; share compliance / security one-pager if available. |

### Rules
- Never argue. Clarify → answer → re-ask for a small next step.
- One email thread, corporate domain only.
- If stuck twice, escalate via notes for your product admin.`;
    default:
      return null;
  }
}

function quizFor(product) {
  const brand = product.slug || product.name;
  return JSON.stringify([
    {
      q: `What is the first paid step when selling ${brand}?`,
      options: [
        "Discovery call",
        "Ignore the prospect",
        "Skip straight to invoice only",
        "Post on social with no follow-up",
      ],
      answer: 0,
    },
    {
      q: "Why must outreach use a corporate email?",
      options: [
        "Free-mail domains are rejected; product pack goes to work emails",
        "It looks prettier in the CRM",
        "Zoom blocks all Gmail users permanently",
        "KYU forbids personal names",
      ],
      answer: 0,
    },
    {
      q: "After a discovery or demo call, notes are due within:",
      options: ["1 hour", "1 week", "Never", "1 month"],
      answer: 0,
    },
    {
      q: "A typical discovery-call deliverable pays:",
      options: ["$40", "$400", "$4", "$0 until signup only"],
      answer: 0,
    },
    {
      q: "To unlock the seller workspace for a product you must:",
      options: [
        "Pass the certification quiz (at least 4 of 5)",
        "Only create an account",
        "Skip training entirely",
        "Wait 30 days",
      ],
      answer: 0,
    },
  ]);
}

async function main() {
  const products = await prisma.product.findMany({ where: { isActive: true } });
  let updated = 0;
  let created = 0;

  for (const p of products) {
    for (const m of MODULES) {
      const existing = await prisma.trainingModule.findFirst({
        where: { productId: p.id, slug: m.slug },
      });
      const data = {
        order: m.order,
        title: m.title,
        bodyMarkdown: bodyFor(m.slug, p),
        quizJson: m.slug === "quiz" ? quizFor(p) : null,
      };
      if (existing) {
        await prisma.trainingModule.update({
          where: { id: existing.id },
          data,
        });
        updated++;
      } else {
        await prisma.trainingModule.create({
          data: { productId: p.id, slug: m.slug, ...data },
        });
        created++;
      }
    }
  }

  console.log(`Training content backfill done. updated=${updated} created=${created}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
