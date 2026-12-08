import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { canonicalizeLinkedInUrl } from "@/lib/linkedin";
import {
  scoreLinkedInPeople,
  scoreLinkedInPeopleHeuristic,
  type LinkedInPersonInput,
} from "@/lib/linkedin-openai";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const productId = String(body.productId ?? "");
  const rawPeople = Array.isArray(body.people) ? body.people : [];
  if (!productId || !rawPeople.length) {
    return NextResponse.json(
      { error: "productId and people[] required" },
      { status: 400 },
    );
  }
  if (rawPeople.length > 50) {
    return NextResponse.json(
      { error: "Score at most 50 people per request" },
      { status: 400 },
    );
  }

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const people: LinkedInPersonInput[] = [];
  const errors: string[] = [];
  for (let i = 0; i < rawPeople.length; i++) {
    const row = rawPeople[i] as Record<string, unknown>;
    const name = String(row.name ?? "").trim();
    if (!name) {
      errors.push(`Row ${i + 1}: name required`);
      continue;
    }
    const urlRaw = String(row.linkedinUrl ?? "").trim();
    const url = urlRaw ? canonicalizeLinkedInUrl(urlRaw) : null;
    if (urlRaw && !url) {
      errors.push(`Row ${i + 1} (${name}): invalid LinkedIn URL`);
      continue;
    }
    people.push({
      name,
      designation: row.designation ? String(row.designation) : null,
      company: row.company ? String(row.company) : null,
      industry: row.industry ? String(row.industry) : null,
      country: row.country ? String(row.country) : null,
      city: row.city ? String(row.city) : null,
      linkedinUrl: url,
      email: row.email ? String(row.email) : null,
      phone: row.phone ? String(row.phone) : null,
      notes: row.notes ? String(row.notes) : null,
    });
  }

  if (!people.length) {
    return NextResponse.json(
      { error: errors[0] || "No valid people to score" },
      { status: 400 },
    );
  }

  const filters = await prisma.productResearchFilter.findMany({
    where: { productId },
    select: { kind: true, value: true },
  });

  const batch = await prisma.linkedInResearchBatch.create({
    data: {
      productId,
      createdById: user.id,
      status: "scoring",
      inputCount: people.length,
    },
  });

  let scored;
  let usedOpenAI = true;
  try {
    scored = await scoreLinkedInPeople({
      productName: product.slug || product.name,
      productCode: product.code,
      filters,
      people,
    });
  } catch (e) {
    usedOpenAI = false;
    scored = scoreLinkedInPeopleHeuristic({ filters, people });
    const msg = e instanceof Error ? e.message : "OpenAI failed";
    await prisma.linkedInResearchBatch.update({
      where: { id: batch.id },
      data: { errorDetail: msg },
    });
  }

  // Mark existing dups
  const urls = scored
    .map((s) => s.linkedinUrl)
    .filter((u): u is string => Boolean(u));
  const existing = urls.length
    ? await prisma.linkedInLead.findMany({
        where: {
          productId,
          isDeleted: false,
          linkedinUrl: { in: urls },
        },
        select: { linkedinUrl: true, id: true },
      })
    : [];
  const existingMap = new Map(existing.map((e) => [e.linkedinUrl, e.id]));

  await prisma.linkedInResearchBatch.update({
    where: { id: batch.id },
    data: {
      status: "ready",
      scoredCount: scored.length,
    },
  });

  return NextResponse.json({
    batchId: batch.id,
    usedOpenAI,
    warnings: errors,
    results: scored.map((s) => ({
      ...s,
      alreadyExists: s.linkedinUrl
        ? Boolean(existingMap.get(s.linkedinUrl))
        : false,
      existingLeadId: s.linkedinUrl
        ? existingMap.get(s.linkedinUrl) ?? null
        : null,
    })),
  });
}
