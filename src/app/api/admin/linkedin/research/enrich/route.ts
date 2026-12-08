import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { canonicalizeLinkedInUrl } from "@/lib/linkedin";
import {
  enrichConfigured,
  enrichPeople,
  type EnrichPersonInput,
} from "@/lib/linkedin-enrich";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ providers: enrichConfigured() });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const rawPeople = Array.isArray(body.people) ? body.people : [];
  if (!rawPeople.length) {
    return NextResponse.json({ error: "people[] required" }, { status: 400 });
  }
  if (rawPeople.length > 30) {
    return NextResponse.json(
      { error: "Enrich at most 30 people per request" },
      { status: 400 },
    );
  }

  const people: EnrichPersonInput[] = [];
  for (const row of rawPeople as Array<Record<string, unknown>>) {
    const name = String(row.name ?? "").trim();
    if (!name) continue;
    const urlRaw = String(row.linkedinUrl ?? "").trim();
    people.push({
      name,
      designation: row.designation ? String(row.designation) : null,
      company: row.company ? String(row.company) : null,
      country: row.country ? String(row.country) : null,
      linkedinUrl: urlRaw ? canonicalizeLinkedInUrl(urlRaw) : null,
      email: row.email ? String(row.email).trim() : null,
    });
  }

  if (!people.length) {
    return NextResponse.json({ error: "No valid people to enrich" }, { status: 400 });
  }

  const results = await enrichPeople(people);
  const foundLinkedIn = results.filter((r) => r.linkedinSource === "search").length;
  const foundEmail = results.filter((r) => r.emailSource === "hunter").length;

  return NextResponse.json({
    providers: enrichConfigured(),
    foundLinkedIn,
    foundEmail,
    results,
  });
}
