"use client";

import Link from "next/link";
import { useState } from "react";
import { ChiLogo } from "@/components/chi/logo";

const HERO = {
  biz: {
    title: "The shortest road from prospect to customer.",
    sub: "customerchi.com finds the companies that need your product, explains why in their own regulations, and puts a trained, verified sales team on every lead. You pay for work delivered.",
    cta1: "Grow my sales",
    href1: "#contact",
    cta2: "See how it works",
    href2: "#how",
    ticks: [
      "Researched prospects every week",
      "Regulation-backed positioning",
      "Sellers paid per deliverable",
    ],
  },
  seller: {
    title: "Sell great products. From anywhere.",
    sub: "Anyone can apply to become a sales professional. Get free training, 100 researched prospects a week and pay for every step you complete. Work online, on your own hours.",
    cta1: "Apply to sell",
    href1: "/signup",
    cta2: "Estimate earnings",
    href2: "#sellers",
    ticks: ["No experience needed", "Free self-paced training", "Paid per deliverable"],
  },
} as const;

const OBJECTIVES = [
  {
    n: "01",
    icon: "🔭",
    title: "Identify prospects",
    text: "Our research team profiles companies that fit your buyer: who they are, what changed, and why they need you now.",
    pts: ["Company profile and trigger events", "LinkedIn page and decision makers"],
    dark: false,
  },
  {
    n: "02",
    icon: "🧲",
    title: "Lead generation",
    text: "Sellers connect with the right people, product material goes out automatically, and discovery calls get booked. Campaigns follow up so no lead goes cold.",
    pts: ["Product material sent on every new contact", "Follow-up campaigns per step"],
    dark: true,
  },
  {
    n: "03",
    icon: "🧭",
    title: "Product positioning",
    text: "Every lead is matched to the regulator mandate and compliance clause your product answers, so the pitch is specific and consistent.",
    pts: ["Mandate and clause per prospect", "One story across site and sellers"],
    dark: false,
  },
  {
    n: "04",
    icon: "🤝",
    title: "Hire a lead and sales team",
    text: "Grow a team of verified, trained sellers in any region without fixed salaries. They are paid only for deliverables you can see.",
    pts: ["Identity-checked sellers", "Pay per deliverable, not per hour"],
    dark: false,
  },
] as const;

const BENEFITS = [
  {
    title: "Showcase your compliance and speed up renewals",
    text: "Show customers exactly which regulation and clause your product helps them meet, so renewal becomes an obvious decision.",
    tag: "Regulator mandate and clause on every lead",
  },
  {
    title: "Keep customers updated on new features",
    text: "Campaigns announce new features to the right contacts at the right step, without your team writing each email.",
    tag: "Automated campaigns per product and step",
  },
  {
    title: "Position your product",
    text: 'A research profile, a "why they may need it" note and a ready demo give sellers one clear, consistent story.',
    tag: "Selling kit uploaded once, used by every seller",
  },
  {
    title: "Show customers where the product can be used",
    text: "Use cases matched to each prospect's industry, region and setup, so buyers see themselves in the product.",
    tag: "Industry and region targeting",
  },
  {
    title: "Remove friction from the sales process",
    text: "Book calls, run demos and send a personal sign-up link from one screen. The buyer signs up on their own when ready.",
    tag: "One-click sign-up links with tracking",
  },
] as const;

const STEPS = [
  {
    name: "Prospecting",
    who: "Research team and seller",
    text: "Researched companies arrive every Monday. The seller confirms the LinkedIn page, identifies the right people and sends connection requests. Adding a corporate email sends the product material automatically.",
    auto: ["100 profiled prospects a week", "Product material emailed"],
    human: ["Confirm the LinkedIn page", "Pick the right people"],
  },
  {
    name: "Discovery",
    who: "Seller",
    text: "A video call is booked straight from the lead. Pain points and current setup are written up within the hour, or the lead is flagged.",
    auto: ["Video call booking", "Red flag if notes are late"],
    human: ["Run the discovery call", "Write up pain points"],
  },
  {
    name: "Presentation and demo",
    who: "Seller",
    text: "The demo is scheduled and held, and a recap email with the presentation link goes out the same day.",
    auto: ["Demo invite and link", "Recap email template"],
    human: ["Run the demo", "Tailor the recap"],
  },
  {
    name: "Proposal and sign-up",
    who: "Seller and buyer",
    text: "A personal sign-up link is generated and emailed. When the buyer creates an account, the sale is credited automatically.",
    auto: ["Link generated and copied into email", "Sign-up credited to the seller"],
    human: ["Send the link", "Answer final questions"],
  },
] as const;

const SELLER_PATH = [
  { icon: "📝", title: "Apply", text: "Create an account in minutes." },
  {
    icon: "🪪",
    title: "Verify",
    text: "Confirm your email or phone, then complete Know your user.",
  },
  { icon: "🎓", title: "Train", text: "Six short modules for each product you choose." },
  { icon: "📬", title: "Sell", text: "Get 100 researched prospects every week." },
  { icon: "💸", title: "Get paid", text: "Earn for every deliverable you complete." },
] as const;

const EST = [
  { what: "Discovery calls held", step: "Step 2", rate: 40, def: 6 },
  { what: "Demos held", step: "Step 3", rate: 120, def: 2 },
  { what: "Customers signed up", step: "Step 4", rate: 150, def: 1 },
] as const;

const TRUST = [
  {
    icon: "🪪",
    title: "Know your user",
    text: "Every seller passes identity, address, sanctions and bank checks before any payout, with ongoing monitoring after that.",
  },
  {
    icon: "⏱️",
    title: "Check in, check out",
    text: "Working time is recorded from check-in to check-out, so effort and results sit side by side.",
  },
  {
    icon: "🎛️",
    title: "Admin control",
    text: "Set goals, campaigns, regions and access levels. Upload selling kits once for everyone.",
  },
] as const;

const PRODUCTS = [
  ["vaptfix.ai", "VF", "#F8AC1B"],
  ["grcmentor.ai", "GM", "#FADCEB"],
  ["grcdepartment.com", "GD", "#CCD7EE"],
  ["testmyplan.ai", "TP", "#F9C9B0"],
  ["artificialdrivinglicence.ai", "AD", "#E58FB7"],
] as const;

const FAQ = {
  biz: [
    [
      "What does customerchi.com do?",
      "It finds companies that fit your product, works them through a four-step sales cycle with trained sellers and automated campaigns, and hands you customers who signed up through a tracked link.",
    ],
    [
      "How do you choose prospects?",
      "Our research team profiles each company: size, location, recent changes, decision makers and the regulation or compliance requirement your product helps them meet.",
    ],
    [
      "Who are the sellers?",
      "Contractors and employees who applied, passed identity checks (Know your user) and completed product training. You can see what each one has done on every lead.",
    ],
    [
      "How is pricing structured?",
      "You pay for deliverables, such as discovery calls, held demos and sign-ups, rather than salaries or retainers. We agree rates per product with you.",
    ],
    [
      "Can we upload our own selling material?",
      "Yes. Your product kit (pitch, demo, objection answers, documents) is uploaded once and every seller uses the same version.",
    ],
  ],
  seller: [
    [
      "Who can apply?",
      "Anyone over 18 with a laptop, a reliable internet connection and a LinkedIn account. No sales experience is needed. Training is free.",
    ],
    [
      "How do I get paid?",
      "You earn a set amount for each deliverable, such as a discovery call, a held demo or a customer sign-up. Payouts start once your identity checks are complete.",
    ],
    [
      "Where do prospects come from?",
      "Every Monday you receive researched prospects for your products, with a company profile and the reason they may need the product.",
    ],
    [
      "How many hours do I need to work?",
      "You choose. Check in when you start and check out when you finish. Your time is recorded so your manager can see your progress.",
    ],
    [
      "Why do you check my identity?",
      "To protect customers and sellers. Know your user checks (identity, address, tax and bank details, sanctions screening) are required by law before money can be paid.",
    ],
  ],
} as const;

const NEED_OPTIONS = [
  "Find prospects",
  "Generate leads",
  "Position my product",
  "Hire a sales team",
  "All of the above",
] as const;

function money(n: number) {
  return "$" + n.toLocaleString("en-US");
}

export function LandingPage() {
  const [aud, setAud] = useState<"biz" | "seller">("biz");
  const [step, setStep] = useState(0);
  const [cnt, setCnt] = useState<number[]>(EST.map((e) => e.def));
  const [faqAud, setFaqAud] = useState<"biz" | "seller">("biz");
  const [faqOpen, setFaqOpen] = useState(0);
  const [form, setForm] = useState({
    name: "",
    email: "",
    site: "",
    need: "Find prospects",
  });
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const hero = HERO[aud];
  const total = EST.reduce((a, e, i) => a + e.rate * cnt[i], 0);
  const faqs = FAQ[faqAud];
  const activeStep = STEPS[step];

  function bump(i: number, d: number) {
    setCnt((prev) => {
      const next = [...prev];
      next[i] = Math.max(0, Math.min(99, next[i] + d));
      return next;
    });
  }

  return (
    <div className="min-w-0 bg-white text-[var(--ink)]">
      {/* Hero */}
      <section
        aria-label="Introduction"
        className="relative overflow-hidden text-[var(--ink)]"
        style={{
          background: "linear-gradient(rgb(255, 248, 242) 0%, rgb(255, 255, 255) 70%)",
        }}
      >
        <svg
          aria-hidden
          viewBox="0 0 1440 820"
          preserveAspectRatio="xMidYMax slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id="dawn" cx="58%" cy="52%" r="45%">
              <stop offset="0" stopColor="#F8AC1B" stopOpacity=".38" />
              <stop offset=".45" stopColor="#F36523" stopOpacity=".12" />
              <stop offset="1" stopColor="#FFF8F2" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity=".6" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="road" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#241F21" />
              <stop offset="1" stopColor="#241F21" stopOpacity=".45" />
            </linearGradient>
          </defs>
          <rect width="1440" height="820" fill="url(#dawn)" />
          <path
            d="M0 470 L110 420 L240 452 L380 360 L520 430 L660 330 L800 410 L930 345 L1080 420 L1210 360 L1330 400 L1440 372 L1440 820 L0 820Z"
            fill="#E3E9F5"
          />
          <rect y="330" width="1440" height="200" fill="url(#mist)" />
          <path
            d="M0 560 L160 480 L330 548 L500 470 L690 560 L860 500 L1020 565 L1190 480 L1440 548 L1440 820 L0 820Z"
            fill="#CCD7EE"
          />
          <path
            d="M0 680 L200 600 L420 662 L640 612 L820 690 L1020 626 L1250 690 L1440 640 L1440 820 L0 820Z"
            fill="#B4C4E6"
          />
          <path
            d="M812 470 C 790 500, 860 520, 846 552"
            stroke="url(#road)"
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M846 552 C 830 600, 720 610, 760 660"
            stroke="url(#road)"
            strokeWidth="18"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M760 660 C 800 720, 980 730, 960 830"
            stroke="#241F21"
            strokeWidth="54"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M760 660 C 800 720, 980 730, 960 830"
            stroke="#F8AC1B"
            strokeWidth="3"
            strokeDasharray="16 18"
            fill="none"
          />
          <circle cx="812" cy="468" r="5" fill="#F8AC1B" />
          <circle cx="812" cy="468" r="16" fill="#F8AC1B" opacity=".18" />
        </svg>

        <div className="lp-wrap relative pt-7">
          <nav
            aria-label="Main"
            className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4"
          >
            <Link href="/" className="flex min-h-11 items-center gap-2.5">
              <ChiLogo />
            </Link>
            <div className="flex flex-wrap gap-x-7 gap-y-1">
              <a className="lp-nav" href="#objectives">
                Platform
              </a>
              <a className="lp-nav" href="#how">
                How it works
              </a>
              <a className="lp-nav" href="#sellers">
                Become a seller
              </a>
              <a className="lp-nav" href="#faq">
                FAQ
              </a>
            </div>
            <div className="flex items-center gap-3">
              <Link className="lp-nav" href="/login">
                Sign in
              </Link>
              <Link className="lp-btn lp-btn-amber min-h-11 px-5" href="/signup">
                Apply to sell
              </Link>
            </div>
          </nav>

          <div className="flex flex-wrap items-center gap-12 py-[88px] pb-[140px]">
            <div className="flex min-w-0 max-w-[640px] flex-[1_1_520px] flex-col gap-7">
              <div
                role="group"
                aria-label="I am"
                className="inline-flex self-start rounded-[3px] border border-[#E7E2E3] bg-white p-1"
              >
                {(
                  [
                    ["biz", "For businesses"],
                    ["seller", "For sellers"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={aud === key}
                    onClick={() => setAud(key)}
                    className={`min-h-10 rounded-[3px] border-0 px-[18px] text-sm font-semibold ${
                      aud === key
                        ? "bg-[var(--ink)] text-white"
                        : "bg-transparent text-[#5C5557]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <h1
                className="text-[clamp(36px,5vw,64px)] font-bold leading-[1.04] text-[var(--ink)]"
                style={{ fontStretch: "118%" }}
              >
                {hero.title}
              </h1>
              <p className="max-w-[560px] text-xl text-[#3A3335]">{hero.sub}</p>
              <div className="flex flex-wrap gap-3">
                <a className="lp-btn lp-btn-amber" href={hero.href1}>
                  {hero.cta1}
                </a>
                <a className="lp-btn lp-btn-ghost" href={hero.href2}>
                  {hero.cta2}
                </a>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#5C5557]">
                {hero.ticks.map((t) => (
                  <span key={t} className="flex items-center gap-2">
                    <span aria-hidden className="text-[#C24E14]">
                      ✓
                    </span>
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Example lead card */}
            <div
              aria-label="Example lead from the platform"
              role="img"
              className="ml-auto flex min-w-0 flex-[0_1_380px] flex-col gap-3"
            >
              <div className="flex flex-col gap-3.5 rounded-md border border-[#E7E2E3] bg-white p-[22px] shadow-[0_24px_48px_rgba(36,31,33,0.12)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="lp-eyebrow text-[#5C5557]">New prospect</span>
                  <span className="rounded-[3px] bg-[#FEF3DD] px-2.5 py-0.5 text-xs font-semibold text-[#8A5A00]">
                    Step 2 · Discovery
                  </span>
                </div>
                <div>
                  <div
                    className="text-[22px] font-semibold text-[var(--ink)]"
                    style={{ fontStretch: "118%" }}
                  >
                    Halden Freight
                  </div>
                  <div className="text-sm text-[#5C5557]">
                    Freight forwarding · Rotterdam, Netherlands · 850 people
                  </div>
                </div>
                <div className="border-l-[3px] border-[var(--orange)] py-1 pl-3 text-sm text-[#3A3335]">
                  Opened a new regional hub and is hiring for IT security roles.
                </div>
                <div className="flex flex-col gap-2 rounded border border-dashed border-[var(--amber)] bg-[#FFF8F2] p-3">
                  <div className="flex justify-between gap-2 text-[13px]">
                    <span className="font-semibold text-[#C24E14]">Regulator mandate</span>
                    <span className="text-[var(--ink)]">EU NIS2 · Art. 21</span>
                  </div>
                  <div className="flex justify-between gap-2 text-[13px]">
                    <span className="font-semibold text-[#C24E14]">Compliance need</span>
                    <span className="text-[var(--ink)]">ISO/IEC 27001 · A 8.8</span>
                  </div>
                </div>
                <div aria-hidden className="flex gap-1.5">
                  <span className="h-1.5 flex-1 rounded-[3px] bg-[var(--amber)]" />
                  <span className="h-1.5 flex-1 rounded-[3px] bg-[var(--amber)]" />
                  <span className="h-1.5 flex-1 rounded-[3px] bg-[#E7E2E3]" />
                  <span className="h-1.5 flex-1 rounded-[3px] bg-[#E7E2E3]" />
                </div>
              </div>
              <div className="flex items-center gap-2.5 self-end rounded bg-[var(--ink)] px-3.5 py-2.5 text-sm text-white shadow-[0_16px_40px_rgba(36,31,33,0.2)]">
                <span
                  aria-hidden
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[var(--amber)] text-[13px] font-bold text-[var(--ink)]"
                >
                  AR
                </span>
                <span>
                  <strong className="font-semibold">Aisha</strong> booked a discovery call ·{" "}
                  <span className="text-[#6B6365]">2 min ago</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why now */}
      <section
        aria-label="Why now"
        className="border-y border-[#E7E2E3] bg-white text-[var(--ink)]"
      >
        <div className="lp-wrap flex flex-wrap items-center gap-x-14 gap-y-8 py-12">
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5">
            <span className="lp-eyebrow text-[#C24E14]">Why buyers stop listening</span>
            <p
              className="text-xl text-[var(--ink)]"
              style={{ fontStretch: "118%" }}
            >
              Buyers ignore generic outreach. Sellers still matter for the &quot;is this right for
              us?&quot; questions.
            </p>
          </div>
          <div className="grid min-w-0 flex-[2_1_560px] grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-6">
            {[
              ["67%", "of B2B buyers prefer to buy without a sales rep (2025)"],
              ["73%", "actively avoid suppliers who send irrelevant outreach"],
              [
                "69%",
                "see conflicts between a supplier's website and what its sellers say",
              ],
            ].map(([n, t]) => (
              <div
                key={n}
                className="flex flex-col gap-1.5 border-l-2 border-[#E7E2E3] pl-4"
              >
                <span
                  className="text-[44px] font-bold leading-none text-[var(--blue)]"
                  style={{ fontStretch: "118%" }}
                >
                  {n}
                </span>
                <span className="text-[15px] text-[#3A3335]">{t}</span>
              </div>
            ))}
          </div>
          <p className="flex-[1_1_100%] text-[13px] text-[#7A7275]">
            Source: Gartner B2B buyer surveys, 2024 and 2025. customerchi.com answers with
            researched, relevant outreach, one consistent story and a self-serve sign-up link
            when the buyer is ready.
          </p>
        </div>
      </section>

      {/* Objectives */}
      <section
        id="objectives"
        aria-labelledby="obj-h"
        className="lp-wrap flex flex-col gap-12 pb-14 pt-28"
      >
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
          <div className="flex max-w-[640px] flex-col gap-3.5">
            <span className="lp-eyebrow text-[var(--orange)]">One platform, four jobs</span>
            <h2 id="obj-h" className="text-[clamp(32px,4vw,46px)] leading-[1.08]">
              Everything between &quot;who should we sell to?&quot; and &quot;they signed up.&quot;
            </h2>
          </div>
          <p className="max-w-[400px] text-[17px] text-[#5C5557]">
            Research, outreach, positioning and people in one place, so nothing gets lost between
            tools and teams.
          </p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-5">
          {OBJECTIVES.map((o) => (
            <article
              key={o.n}
              className={`lp-card flex min-h-[300px] flex-col gap-4 ${
                o.dark
                  ? "border-[var(--blue)] bg-[var(--blue)] text-white"
                  : "border-[#E7E2E3] bg-white text-[var(--ink)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  aria-hidden
                  className={`flex h-12 w-12 items-center justify-center rounded text-[22px] ${
                    o.dark ? "bg-[rgba(248,172,27,0.18)]" : "bg-[#FEF3DD]"
                  }`}
                >
                  {o.icon}
                </span>
                <span
                  className="text-[15px] font-semibold opacity-55"
                  style={{ fontStretch: "118%" }}
                >
                  {o.n}
                </span>
              </div>
              <h3 className="text-2xl">{o.title}</h3>
              <p className="opacity-82">{o.text}</p>
              <ul className="mt-auto flex list-none flex-col gap-1.5 p-0 text-sm">
                {o.pts.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span
                      aria-hidden
                      className={o.dark ? "text-[var(--amber)]" : "text-[var(--orange)]"}
                    >
                      ●
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Benefits */}
      <section aria-labelledby="ben-h" className="lp-wrap pb-28 pt-14">
        <div className="flex flex-wrap items-start gap-12">
          <div className="sticky top-6 flex min-w-0 flex-[1_1_340px] flex-col gap-[18px]">
            <span className="lp-eyebrow text-[var(--orange)]">What it does for your product</span>
            <h2 id="ben-h" className="text-[clamp(28px,3.5vw,40px)] leading-[1.1]">
              Less chasing. More customers who already see why they need you.
            </h2>
            <p className="text-[17px] text-[#5C5557]">
              Every lead arrives with the reason to buy written down: the regulation they must
              meet, the clause it comes from, and the product that answers it.
            </p>
            <a className="lp-btn lp-btn-ink self-start" href="#contact">
              Talk to us about your product
            </a>
          </div>
          <ol className="m-0 flex min-w-0 flex-[1.4_1_520px] list-none flex-col gap-3 p-0">
            {BENEFITS.map((b, i) => (
              <li key={b.title} className="lp-card flex items-start gap-5 p-6">
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[15px] font-bold text-[var(--amber)]"
                  style={{ fontStretch: "118%" }}
                >
                  {i + 1}
                </span>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <h3 className="text-xl">{b.title}</h3>
                  <p className="text-[#5C5557]">{b.text}</p>
                  <span className="text-[13px] font-semibold text-[var(--blue)]">{b.tag}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how"
        aria-labelledby="how-h"
        className="bg-[#FDEEF5] py-28"
      >
        <div className="lp-wrap flex flex-col gap-10">
          <div className="flex max-w-[720px] flex-col gap-3.5">
            <span className="lp-eyebrow text-[var(--orange)]">How it works</span>
            <h2 id="how-h" className="text-[clamp(32px,4vw,46px)] leading-[1.08]">
              Four steps from prospect to customer
            </h2>
            <p className="text-[17px] text-[#5C5557]">
              Every lead follows the same path. Automation does the routine work and people do the
              conversations, and you can see every step.
            </p>
          </div>

          <svg
            aria-hidden
            viewBox="0 0 1120 120"
            preserveAspectRatio="none"
            className="block h-24 w-full"
          >
            <path
              d="M10 90 H140 C 260 90, 300 30, 420 30 S 580 90, 700 90 S 860 30, 980 30 H1110"
              stroke="#241F21"
              strokeWidth="22"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M10 90 H140 C 260 90, 300 30, 420 30 S 580 90, 700 90 S 860 30, 980 30 H1110"
              stroke="#F8AC1B"
              strokeWidth="2.5"
              strokeDasharray="12 12"
              fill="none"
            />
            <circle cx="140" cy="90" r="11" fill="#F8AC1B" stroke="#241F21" strokeWidth="4" />
            <circle cx="420" cy="30" r="11" fill="#F8AC1B" stroke="#241F21" strokeWidth="4" />
            <circle cx="700" cy="90" r="11" fill="#F8AC1B" stroke="#241F21" strokeWidth="4" />
            <circle cx="980" cy="30" r="11" fill="#F8AC1B" stroke="#241F21" strokeWidth="4" />
          </svg>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-4">
            {STEPS.map((s, i) => {
              const on = step === i;
              return (
                <button
                  key={s.name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setStep(i)}
                  className={`flex min-h-[150px] flex-col gap-2 rounded-md border p-5 text-left ${
                    on
                      ? "border-[var(--blue)] bg-[var(--blue)] text-white"
                      : "border-[#E7E2E3] bg-white text-[var(--ink)]"
                  }`}
                >
                  <span
                    className={`text-sm font-bold ${on ? "text-[var(--amber)]" : "text-[var(--orange)]"}`}
                    style={{ fontStretch: "118%" }}
                  >
                    Step {i + 1}
                  </span>
                  <span
                    className="text-[19px] font-semibold leading-tight"
                    style={{ fontStretch: "118%" }}
                  >
                    {s.name}
                  </span>
                  <span className="text-sm opacity-75">{s.who}</span>
                </button>
              );
            })}
          </div>

          <div className="lp-card flex flex-wrap gap-x-12 gap-y-6 p-8">
            <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-2.5">
              <span className="lp-eyebrow text-[var(--orange)]">Step {step + 1}</span>
              <h3 className="text-[28px]">{activeStep.name}</h3>
              <p className="text-[#5C5557]">{activeStep.text}</p>
            </div>
            <div className="grid min-w-0 flex-[1_1_360px] grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-[#6B6365]">Automated</span>
                {activeStep.auto.map((t) => (
                  <span key={t} className="flex gap-2">
                    <span aria-hidden className="text-[var(--blue)]">
                      ⚙
                    </span>
                    {t}
                  </span>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-[#6B6365]">Done by a person</span>
                {activeStep.human.map((t) => (
                  <span key={t} className="flex gap-2">
                    <span aria-hidden className="text-[var(--orange)]">
                      ●
                    </span>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sellers */}
      <section
        id="sellers"
        aria-labelledby="sel-h"
        className="bg-[#FEF3DD] py-28 text-[var(--ink)]"
      >
        <div className="lp-wrap flex flex-col gap-14">
          <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
            <div className="flex max-w-[700px] flex-col gap-3.5">
              <span className="lp-eyebrow text-[#C24E14]">Become a seller</span>
              <h2
                id="sel-h"
                className="text-[clamp(36px,5vw,56px)] leading-[1.02] text-[var(--ink)]"
              >
                Anyone can apply.
                <br />
                Work online.
                <br />
                <span className="text-[var(--orange)]">Earn money.</span>
              </h2>
            </div>
            <p className="max-w-[420px] text-lg text-[#3A3335]">
              No experience needed. We train you, give you researched prospects every week and pay
              you for each piece of work you deliver. Work from wherever you are, on hours you
              choose.
            </p>
          </div>

          <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-4 p-0">
            {SELLER_PATH.map((s, i) => (
              <li
                key={s.title}
                className="flex flex-col gap-2 rounded-md border border-[#F3DDB0] bg-white p-5"
              >
                <span aria-hidden className="text-[26px]">
                  {s.icon}
                </span>
                <span
                  className="text-[19px] font-semibold text-[var(--ink)]"
                  style={{ fontStretch: "118%" }}
                >
                  {i + 1}. {s.title}
                </span>
                <span className="text-sm text-[#5C5557]">{s.text}</span>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-stretch gap-6">
            <div className="flex min-w-0 flex-[1.3_1_520px] flex-col gap-5 rounded-md border border-[#F3DDB0] bg-white p-8">
              <div className="flex flex-col gap-1.5">
                <h3 className="text-[26px] text-[var(--ink)]">Estimate what you could earn</h3>
                <p className="text-sm text-[#5C5557]">
                  Set how much work you expect to complete each week.
                </p>
              </div>
              <div className="flex flex-col">
                {EST.map((e, i) => (
                  <div
                    key={e.what}
                    className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[#F0E8EA] py-3.5"
                  >
                    <div className="flex min-w-0 flex-[1_1_200px] flex-col">
                      <span className="font-semibold text-[var(--ink)]">{e.what}</span>
                      <span className="text-[13px] text-[#7A7275]">
                        {money(e.rate)} each · {e.step}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        className="lp-stepper"
                        aria-label={`Fewer ${e.what}`}
                        onClick={() => bump(i, -1)}
                      >
                        −
                      </button>
                      <span
                        aria-live="polite"
                        className="w-9 text-center text-xl font-semibold tabular-nums"
                        style={{ fontStretch: "118%" }}
                      >
                        {cnt[i]}
                      </span>
                      <button
                        type="button"
                        className="lp-stepper"
                        aria-label={`More ${e.what}`}
                        onClick={() => bump(i, 1)}
                      >
                        +
                      </button>
                    </div>
                    <span className="w-[84px] text-right tabular-nums text-[#3A3335]">
                      {money(e.rate * cnt[i])}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t border-[#F0E8EA] pt-5">
                <div className="flex flex-col">
                  <span className="text-[13px] font-semibold text-[#5C5557]">Per week</span>
                  <span
                    aria-live="polite"
                    className="text-[48px] font-bold leading-[1.05] tabular-nums text-[#C24E14]"
                    style={{ fontStretch: "118%" }}
                  >
                    {money(total)}
                  </span>
                </div>
                <div className="flex flex-col text-right">
                  <span className="text-[13px] font-semibold text-[#5C5557]">About per month</span>
                  <span
                    className="text-[28px] font-semibold tabular-nums text-[var(--ink)]"
                    style={{ fontStretch: "118%" }}
                  >
                    {money(Math.round((total * 52) / 12))}
                  </span>
                </div>
              </div>
              <p className="text-[13px] text-[#7A7275]">
                Example rates for illustration only. Real rates are set per product and shown
                before you start. Earnings are paid only after your identity checks (Know your
                user) are complete.
              </p>
            </div>

            <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4">
              <div className="flex flex-col gap-3.5 rounded-md border border-[#F3DDB0] bg-white p-7 text-[var(--ink)]">
                <h3 className="text-[22px]">What you need</h3>
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {[
                    "18 or older",
                    "A laptop and reliable internet",
                    "A LinkedIn account",
                    "Good written English",
                    "Valid ID and a bank account for payouts",
                  ].map((t) => (
                    <li key={t} className="flex gap-2.5">
                      <span aria-hidden className="font-bold text-[var(--orange)]">
                        ✓
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-1 flex-col gap-3.5 rounded-md border border-[#F3DDB0] bg-white p-7">
                <h3 className="text-[22px] text-[var(--ink)]">Ready to start?</h3>
                <p className="text-[#5C5557]">
                  Applying takes about five minutes. You choose your products after you verify
                  your email or phone.
                </p>
                <Link className="lp-btn lp-btn-amber self-start" href="/signup">
                  Apply to sell
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust */}
      <section
        aria-labelledby="trust-h"
        className="lp-wrap flex flex-col gap-10 pb-14 pt-28"
      >
        <div className="flex max-w-[720px] flex-col gap-3.5">
          <span className="lp-eyebrow text-[var(--orange)]">Trust on both sides</span>
          <h2 id="trust-h" className="text-[clamp(28px,3.5vw,42px)] leading-[1.1]">
            Verified sellers, recorded work, and you stay in control.
          </h2>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-5">
          {TRUST.map((t) => (
            <div key={t.title} className="lp-card flex flex-col gap-2.5">
              <span aria-hidden className="text-[26px]">
                {t.icon}
              </span>
              <h3 className="text-[19px]">{t.title}</h3>
              <p className="text-[15px] text-[#5C5557]">{t.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Products banner */}
      <section aria-labelledby="prod-h" className="lp-wrap pb-28 pt-14">
        <div className="flex flex-wrap items-center justify-between gap-8 rounded-[3px] bg-[var(--blue)] p-12 text-white">
          <div className="flex flex-[1_1_320px] flex-col gap-2.5">
            <span className="lp-eyebrow text-[var(--amber)]">Now selling</span>
            <h2 id="prod-h" className="text-[32px] leading-[1.15] text-white">
              Products our sellers represent today
            </h2>
            <p className="text-[#D6DDEE]">
              Pick one or several when you join. More are added by the platform team.
            </p>
          </div>
          <ul className="m-0 flex flex-[1.4_1_480px] list-none flex-wrap gap-2.5 p-0">
            {PRODUCTS.map(([name, initials, bg]) => (
              <li
                key={name}
                className="flex flex-wrap items-center gap-2.5 rounded-[3px] border border-white/28 bg-white/8 py-2.5 pl-2.5 pr-4"
              >
                <span
                  aria-hidden
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[11px] font-bold text-[var(--ink)]"
                  style={{ background: bg }}
                >
                  {initials}
                </span>
                <span className="font-medium">{name}</span>
                <a
                  href={`/partnership?product=${encodeURIComponent(initials)}`}
                  className="ml-auto text-xs font-semibold text-[var(--amber)] underline-offset-2 hover:underline"
                >
                  Request a quote
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 w-full basis-full text-sm text-[#D6DDEE]">
            Partnership quotes for every product:{" "}
            <a href="/partnership" className="font-semibold text-[var(--amber)] underline-offset-2 hover:underline">
              Open partnership page
            </a>
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-h" className="bg-[#FDEEF5] py-28">
        <div className="lp-wrap flex flex-wrap gap-12">
          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5">
            <span className="lp-eyebrow text-[var(--orange)]">Questions</span>
            <h2 id="faq-h" className="text-[clamp(28px,3.5vw,42px)] leading-[1.1]">
              Good to know
            </h2>
            <div role="group" aria-label="Questions for" className="flex flex-wrap gap-2">
              {(
                [
                  ["biz", "Businesses"],
                  ["seller", "Sellers"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={faqAud === key}
                  onClick={() => {
                    setFaqAud(key);
                    setFaqOpen(0);
                  }}
                  className={`min-h-11 rounded-[3px] border border-[var(--ink)] px-[18px] font-semibold ${
                    faqAud === key
                      ? "bg-[var(--ink)] text-[#FFF8F2]"
                      : "bg-transparent text-[var(--ink)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex min-w-0 flex-[2_1_560px] flex-col">
            {faqs.map(([q, a], i) => {
              const open = faqOpen === i;
              return (
                <div key={q} className="border-t border-[#D4CDCF]">
                  <button
                    type="button"
                    className="faq-q flex w-full items-center justify-between gap-4 py-5 text-left text-[17px] font-semibold text-[var(--ink)]"
                    aria-expanded={open}
                    onClick={() => setFaqOpen(open ? -1 : i)}
                  >
                    <span>{q}</span>
                    <span
                      aria-hidden
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg ${
                        open
                          ? "bg-[var(--ink)] text-[var(--amber)]"
                          : "bg-transparent text-[var(--ink)]"
                      }`}
                    >
                      {open ? "−" : "+"}
                    </span>
                  </button>
                  {open ? (
                    <p className="pb-6 pr-12 text-[#5C5557]">{a}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact */}
      <section
        id="contact"
        aria-label="Get started"
        className="lp-wrap py-28"
      >
        <div className="flex flex-wrap gap-6">
          <div className="lp-card flex min-w-0 flex-[1.2_1_480px] flex-col gap-5 p-10">
            <span className="lp-eyebrow text-[var(--orange)]">For businesses</span>
            <h2 className="text-[34px] leading-[1.1]">
              Put customerchi to work on your product
            </h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-medium">Your name</span>
                <input
                  className="lp-field"
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-medium">Work email</span>
                <input
                  className="lp-field"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-medium">Product website</span>
                <input
                  className="lp-field"
                  type="url"
                  placeholder="https://"
                  value={form.site}
                  onChange={(e) => setForm({ ...form, site: e.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-medium">What do you need most?</span>
                <select
                  className="lp-field"
                  value={form.need}
                  onChange={(e) => setForm({ ...form, need: e.target.value })}
                >
                  {NEED_OPTIONS.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              className="lp-btn lp-btn-ink self-start"
              onClick={() => {
                if (!form.name.trim() || !form.email.trim()) {
                  setFormMsg("Please add your name and work email.");
                  return;
                }
                setFormMsg("Thanks — we’ll be in touch shortly.");
              }}
            >
              Request a walkthrough
            </button>
            {formMsg ? (
              <p className="text-sm font-medium text-[var(--blue)]">{formMsg}</p>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4 rounded-md bg-[var(--amber)] p-10 text-[var(--ink)]">
            <span className="lp-eyebrow">For sellers</span>
            <h2 className="text-[34px] leading-[1.1]">Your next job could start today.</h2>
            <p className="text-[17px]">
              Apply, verify, train, and you&apos;ll get your first prospects the following Monday.
            </p>
            <Link className="lp-btn lp-btn-ink mt-auto self-start" href="/signup">
              Apply to sell
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E7E2E3] bg-white text-[#5C5557]">
        <div className="lp-wrap flex flex-wrap justify-between gap-x-12 gap-y-6 py-12">
          <div className="flex max-w-[360px] flex-col gap-2">
            <ChiLogo />
            <span className="text-sm">
              Prospects, leads, positioning and a sales team, on one platform.
            </span>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <a className="lp-nav" href="#objectives">
              Platform
            </a>
            <a className="lp-nav" href="#how">
              How it works
            </a>
            <a className="lp-nav" href="#sellers">
              Become a seller
            </a>
            <Link className="lp-nav" href="/login">
              Sign in
            </Link>
            <a className="lp-nav" href="#">
              Privacy
            </a>
            <a className="lp-nav" href="#">
              Terms
            </a>
          </div>
          <p className="flex-[1_1_100%] text-[13px] text-[#8A8285]">© 2026 customerchi.com</p>
        </div>
      </footer>
    </div>
  );
}
