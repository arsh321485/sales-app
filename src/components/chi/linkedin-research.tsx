"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BusyButton } from "@/components/chi/busy-button";

type Product = { id: string; code: string; name: string };

type Scored = {
  name: string;
  designation: string | null;
  company: string | null;
  industry: string | null;
  country: string | null;
  city: string | null;
  linkedinUrl: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  normalizedTitle: string | null;
  relevanceScore: number;
  relevanceReason: string;
  discardSuggested: boolean;
  alreadyExists: boolean;
  existingLeadId: string | null;
  keep: boolean;
};

const CSV_HEADERS =
  "name,designation,company,industry,country,city,linkedinUrl,email,phone,notes";

function parseCsv(text: string): Array<Record<string, string>> {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = (cols[idx] ?? "").trim();
    });
    // aliases
    if (!row.name && row.fullname) row.name = row.fullname;
    if (!row.linkedinurl && row.linkedin_url) row.linkedinurl = row.linkedin_url;
    if (!row.linkedinurl && row.linkedin) row.linkedinurl = row.linkedin;
    if (!row.designation && row.title) row.designation = row.title;
    rows.push(row);
  }
  return rows;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else inQ = !inQ;
    } else if (ch === "," && !inQ) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function parsePaste(text: string): Array<Record<string, string>> {
  // TSV or "Name | Title | Company | LinkedIn URL"
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.includes("\t")
        ? line.split("\t")
        : line.includes("|")
          ? line.split("|")
          : line.split(",");
      const [name, designation, company, linkedinUrl, email] = parts.map((p) =>
        p.trim(),
      );
      return {
        name: name || "",
        designation: designation || "",
        company: company || "",
        linkedinurl: linkedinUrl || "",
        email: email || "",
      };
    })
    .filter((r) => r.name);
}

type PersonPayload = {
  name: string;
  designation: string | null;
  company: string | null;
  industry: string | null;
  country: string | null;
  city: string | null;
  linkedinUrl: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
};

function parsePeople(raw: string): PersonPayload[] {
  const rows = raw.trim().toLowerCase().startsWith("name,")
    ? parseCsv(raw)
    : parsePaste(raw);
  return rows.map((p) => ({
    name: p.name || p.fullname || "",
    designation: p.designation || p.title || null,
    company: p.company || null,
    industry: p.industry || null,
    country: p.country || null,
    city: p.city || null,
    linkedinUrl: p.linkedinurl || p.linkedin_url || p.linkedin || null,
    email: p.email || null,
    phone: p.phone || null,
    notes: p.notes || null,
  }));
}

function toCsv(people: PersonPayload[]): string {
  const escape = (v: string | null) => {
    const s = v ?? "";
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [
    CSV_HEADERS,
    ...people.map((p) =>
      [
        p.name,
        p.designation,
        p.company,
        p.industry,
        p.country,
        p.city,
        p.linkedinUrl,
        p.email,
        p.phone,
        p.notes,
      ]
        .map(escape)
        .join(","),
    ),
  ];
  return lines.join("\n");
}

export function LinkedInResearchPanel({ products }: { products: Product[] }) {
  const router = useRouter();
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [enrichBusy, setEnrichBusy] = useState(false);
  const [approveBusy, setApproveBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [usedOpenAI, setUsedOpenAI] = useState(true);
  const [results, setResults] = useState<Scored[]>([]);

  const kept = useMemo(
    () => results.filter((r) => r.keep && !r.alreadyExists && r.linkedinUrl),
    [results],
  );

  async function enrich() {
    setEnrichBusy(true);
    setMsg(null);
    const people = parsePeople(raw);
    if (!people.length) {
      setMsg({
        ok: false,
        text: "Paste people first (name + company helps find LinkedIn).",
      });
      setEnrichBusy(false);
      return;
    }
    try {
      const res = await fetch("/api/admin/linkedin/research/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ people }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || "Enrichment failed" });
      } else {
        const enriched = (data.results as Array<{
          name: string;
          designation: string | null;
          company: string | null;
          country: string | null;
          linkedinUrl: string | null;
          email: string | null;
          linkedinSource: string;
          emailSource: string;
        }>).map((r, i) => ({
          ...people[i],
          name: r.name,
          designation: r.designation ?? people[i]?.designation ?? null,
          company: r.company ?? people[i]?.company ?? null,
          country: r.country ?? people[i]?.country ?? null,
          linkedinUrl: r.linkedinUrl,
          email: r.email,
        }));
        setRaw(toCsv(enriched));
        setMsg({
          ok: true,
          text: `Found ${data.foundLinkedIn} LinkedIn URL(s) and ${data.foundEmail} email(s). Review the CSV, then Score with GPT.`,
        });
      }
    } catch {
      setMsg({ ok: false, text: "Network error" });
    }
    setEnrichBusy(false);
  }

  async function score() {
    setBusy(true);
    setMsg(null);
    setResults([]);
    setBatchId(null);

    const payload = parsePeople(raw);

    if (!payload.length) {
      setMsg({
        ok: false,
        text: "Paste CSV (with header) or lines: Name | Title | Company | LinkedIn URL",
      });
      setBusy(false);
      return;
    }

    try {
      const res = await fetch("/api/admin/linkedin/research/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, people: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || "Scoring failed" });
      } else {
        setBatchId(data.batchId);
        setUsedOpenAI(Boolean(data.usedOpenAI));
        setResults(
          (data.results as Scored[]).map((r) => ({
            ...r,
            keep: !r.discardSuggested && !r.alreadyExists && Boolean(r.linkedinUrl),
          })),
        );
        const warn = Array.isArray(data.warnings) && data.warnings.length
          ? ` (${data.warnings.length} row warning(s))`
          : "";
        setMsg({
          ok: true,
          text: data.usedOpenAI
            ? `Scored ${data.results.length} people with GPT${warn}.`
            : `Scored ${data.results.length} with heuristic fallback (check OPENAI_API_KEY)${warn}.`,
        });
      }
    } catch {
      setMsg({ ok: false, text: "Network error" });
    }
    setBusy(false);
  }

  async function approve() {
    if (!kept.length) return;
    setApproveBusy(true);
    setMsg(null);
    try {
      const discardedCount = results.filter((r) => !r.keep).length;
      const res = await fetch("/api/admin/linkedin/research/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          batchId,
          discardedCount,
          people: kept,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || "Approve failed" });
      } else {
        setMsg({
          ok: true,
          text: `Approved ${data.created} lead(s)${
            data.skipped?.length ? `, skipped ${data.skipped.length}` : ""
          }.`,
        });
        setResults([]);
        setRaw("");
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "Network error" });
    }
    setApproveBusy(false);
  }

  function toggle(i: number) {
    setResults((prev) =>
      prev.map((r, idx) => (idx === i ? { ...r, keep: !r.keep } : r)),
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">Intake</h2>
        <p className="mt-1 text-sm text-[#5C5557]">
          Paste names (company + title help). Use{" "}
          <strong>Find LinkedIn &amp; email</strong> to look up missing
          profile URLs from public web search (and Hunter for email if
          configured). Then <strong>Score with GPT</strong>. Nothing is
          invented — only values found in search/API results.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <select
            className="lp-field"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>
          <label className="text-sm">
            <span className="mb-1 block font-semibold text-[#5C5557]">
              Or upload CSV
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="block w-full text-sm"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setRaw(await f.text());
              }}
            />
          </label>
        </div>
        <textarea
          className="lp-field mt-3 min-h-40 w-full font-mono text-sm"
          placeholder={`${CSV_HEADERS}\nAda Chen,CISO,Halden Freight,,India,,https://www.linkedin.com/in/example,,`}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
        />
        <div className="mt-3 flex flex-wrap gap-3">
          <BusyButton
            busy={enrichBusy}
            idleLabel="Find LinkedIn & email"
            busyLabel="Searching…"
            disabled={!raw.trim() || busy}
            className="lp-btn lp-btn-amber"
            onClick={() => void enrich()}
          />
          <BusyButton
            busy={busy}
            idleLabel="Score with GPT"
            busyLabel="Scoring…"
            disabled={!raw.trim() || !productId || enrichBusy}
            className="lp-btn lp-btn-ghost"
            onClick={() => void score()}
          />
          <a
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(CSV_HEADERS + "\n")}`}
            download="linkedin-research-template.csv"
            className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm"
          >
            Download CSV template
          </a>
        </div>
        <p className="mt-2 text-xs text-[#7A7275]">
          LinkedIn lookup uses Serper/Brave if set, otherwise free DuckDuckGo
          search. Email needs <code className="text-[11px]">HUNTER_API_KEY</code>.
          Optional: <code className="text-[11px]">SERPER_API_KEY</code> for
          better Google results.
        </p>
        {msg ? (
          <p
            className={`mt-3 text-sm font-medium ${
              msg.ok ? "text-emerald-700" : "text-[var(--red-flag)]"
            }`}
          >
            {msg.text}
            {!usedOpenAI && msg.ok ? " · heuristic" : ""}
          </p>
        ) : null}
      </div>

      {results.length ? (
        <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">
              Review queue · {kept.length} selected of {results.length}
            </h2>
            <BusyButton
              busy={approveBusy}
              idleLabel={`Approve ${kept.length} into leads`}
              busyLabel="Saving…"
              disabled={!kept.length}
              onClick={() => void approve()}
            />
          </div>
          <ul className="mt-4 space-y-2">
            {results.map((r, i) => (
              <li
                key={`${r.name}-${i}`}
                className={`rounded-[3px] border px-3 py-2 ${
                  r.alreadyExists
                    ? "border-[#F0E8EA] bg-[#FAF7F8] opacity-70"
                    : "border-[#E7E2E3]"
                }`}
              >
                <label className="flex flex-wrap items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={r.keep}
                    disabled={r.alreadyExists || !r.linkedinUrl}
                    onChange={() => toggle(i)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {r.name}{" "}
                      <span className="text-sm font-normal text-[#5C5557]">
                        score {r.relevanceScore}
                        {r.discardSuggested ? " · low fit" : ""}
                        {r.alreadyExists ? " · already exists" : ""}
                        {!r.linkedinUrl ? " · missing LinkedIn URL" : ""}
                      </span>
                    </p>
                    <p className="text-sm text-[#5C5557]">
                      {r.normalizedTitle || r.designation || "—"}
                      {r.company ? ` · ${r.company}` : ""}
                      {r.email ? ` · ${r.email}` : ""}
                    </p>
                    <p className="text-xs text-[#7A7275]">{r.relevanceReason}</p>
                    {r.linkedinUrl ? (
                      <a
                        href={r.linkedinUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-[var(--blue)]"
                      >
                        {r.linkedinUrl}
                      </a>
                    ) : null}
                  </div>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
