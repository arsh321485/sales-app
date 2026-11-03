import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";
import { researchOrganizationWithOpenAI } from "@/lib/research-openai";
import { recordClaims, publishOrgField, type ClaimInput } from "@/lib/research-claims";

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

export const maxDuration = 120;

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await ctx.params;
    if (!isMongoObjectId(id)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const org = await prisma.organization.findFirst({
      where: { id, isDeleted: false },
    });
    if (!org) return NextResponse.json({ error: "Not found" }, { status: 404 });

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    const applyContacts = body.applyContacts !== false;
    const applyCerts = body.applyCertifications !== false;
    const applyProfile = body.applyProfile !== false;

    const job = await prisma.researchJob.create({
      data: {
        organizationId: id,
        jobType: "openai_research",
        status: "Running",
        startedAt: new Date(),
        createdById: user.id,
      },
    });

    try {
      const result = await researchOrganizationWithOpenAI({
        orgName: org.orgName,
        websiteDomain: org.websiteDomain,
        industry: org.industry,
        city: org.city,
        country: org.country,
        extraContext: str(body.extraContext) ?? org.notes,
      });

      const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
      const sourceName = "OpenAI research";
      const sourceUrl = result.sources[0] ?? null;
      const published: string[] = [];
      const claims: ClaimInput[] = [];

      if (applyProfile && result.company) {
        const fieldMap: Array<{ field: string; value: string | null; confidence: number }> = [
          { field: "description", value: str(result.company.description), confidence: 0.75 },
          { field: "industry", value: str(result.company.industry), confidence: 0.8 },
          { field: "subIndustry", value: str(result.company.subIndustry), confidence: 0.75 },
          { field: "businessModel", value: str(result.company.businessModel), confidence: 0.75 },
          { field: "productsServices", value: str(result.company.productsServices), confidence: 0.75 },
          { field: "targetCustomers", value: str(result.company.targetCustomers), confidence: 0.7 },
          { field: "mainMarkets", value: str(result.company.mainMarkets), confidence: 0.7 },
          { field: "companyType", value: str(result.company.companyType), confidence: 0.7 },
          { field: "employeeRange", value: str(result.company.employeeRange), confidence: 0.65 },
          { field: "businessStage", value: str(result.company.businessStage), confidence: 0.65 },
        ];

        for (const f of fieldMap) {
          if (!f.value) continue;
          claims.push({
            entityType: "organization",
            entityId: id,
            field: f.field,
            value: f.value,
            sourceName,
            sourceUrl,
            method: "llm",
            confidence: f.confidence,
            modelVersion: model,
            createdById: user.id,
          });
        }
        if (claims.length) await recordClaims(claims);

        for (const f of fieldMap) {
          if (!f.value || f.confidence < 0.8) continue;
          const ok = await publishOrgField({
            orgId: id,
            field: f.field,
            value: f.value,
            sourceName,
            method: "llm",
            confidence: f.confidence,
          });
          if (ok) published.push(f.field);
        }

        // Lower-confidence fields still fill blanks on the org profile
        const blankFill: Record<string, string | null | undefined> = {};
        const c = result.company;
        if (!org.description && c.description) blankFill.description = str(c.description);
        if (!org.industry && c.industry) blankFill.industry = str(c.industry);
        if (!org.subIndustry && c.subIndustry) blankFill.subIndustry = str(c.subIndustry);
        if (!org.businessModel && c.businessModel) blankFill.businessModel = str(c.businessModel);
        if (!org.productsServices && c.productsServices)
          blankFill.productsServices = str(c.productsServices);
        if (!org.targetCustomers && c.targetCustomers)
          blankFill.targetCustomers = str(c.targetCustomers);
        if (!org.mainMarkets && c.mainMarkets) blankFill.mainMarkets = str(c.mainMarkets);
        if (!org.companyType && c.companyType) blankFill.companyType = str(c.companyType);
        if (!org.employeeRange && c.employeeRange) blankFill.employeeRange = str(c.employeeRange);
        if (!org.businessStage && c.businessStage) blankFill.businessStage = str(c.businessStage);
        if (!org.city && c.city) blankFill.city = str(c.city);
        if (c.country && org.country === "India") blankFill.country = str(c.country);
        if (!org.foundedYear && typeof c.foundedYear === "number") {
          blankFill.foundedYear = String(c.foundedYear);
        }

        const updateData: Record<string, unknown> = {
          lastVerifiedAt: new Date(),
          researchStatus: org.researchStatus === "Draft" ? "Needs review" : org.researchStatus,
        };
        for (const [k, v] of Object.entries(blankFill)) {
          if (v == null) continue;
          if (k === "foundedYear") {
            const n = Number(v);
            if (!Number.isNaN(n)) updateData.foundedYear = n;
          } else {
            updateData[k] = v;
            if (!published.includes(k)) published.push(k);
          }
        }
        if (str(result.company.opportunities)) {
          const opp = str(result.company.opportunities)!;
          updateData.notes = org.notes
            ? `${org.notes}\n\n[AI opportunities] ${opp}`
            : `[AI opportunities] ${opp}`;
        }
        await prisma.organization.update({ where: { id }, data: updateData as never });
      }

      const createdCerts = [];
      if (applyCerts) {
        for (const cert of result.certifications) {
          const name = str(cert.name);
          if (!name) continue;
          const row = await prisma.organizationCertification.create({
            data: {
              organizationId: id,
              name,
              standard: str(cert.standard),
              certificationBody: str(cert.certificationBody),
              accreditationBody: str(cert.accreditationBody),
              status: str(cert.status) || "Unknown",
              scope: str(cert.scope),
              certificateNumber: str(cert.certificateNumber),
              notes: str(cert.notes),
              sourceUrl,
              verificationStatus: "AI",
            },
          });
          createdCerts.push(row);
        }
      }

      const createdContacts = [];
      if (applyContacts) {
        for (const person of result.contacts) {
          const fullName = str(person.fullName);
          if (!fullName) continue;
          // Skip inventing contacts that are clearly placeholder-only without designation
          const row = await prisma.contact.create({
            data: {
              organizationId: id,
              fullName,
              designation: str(person.designation),
              department: str(person.department),
              seniority: str(person.seniority),
              email: str(person.email),
              linkedinUrl: str(person.linkedinUrl),
              sourceUrl,
              emailOrigin: person.email ? "AI research" : null,
              isPrimary: false,
            },
          });
          createdContacts.push(row);
          if (person.notes) {
            await recordClaims([
              {
                entityType: "contact",
                entityId: row.id,
                field: "notes",
                value: String(person.notes),
                sourceName,
                sourceUrl,
                method: "llm",
                confidence: 0.55,
                modelVersion: model,
                createdById: user.id,
              },
            ]);
          }
        }
      }

      const completed = await prisma.researchJob.update({
        where: { id: job.id },
        data: {
          status: "Completed",
          finishedAt: new Date(),
          summary: `OpenAI (${model}): ${published.length} profile fields, ${createdCerts.length} certs, ${createdContacts.length} contacts. Sources: ${result.sources.slice(0, 3).join("; ") || "n/a"}`,
        },
      });

      return NextResponse.json({
        job: completed,
        result,
        published,
        certifications: createdCerts,
        contacts: createdContacts,
        confidenceNotes: result.confidenceNotes,
      });
    } catch (aiErr) {
      const message = aiErr instanceof Error ? aiErr.message : "AI research failed";
      const failed = await prisma.researchJob.update({
        where: { id: job.id },
        data: { status: "Failed", finishedAt: new Date(), error: message },
      });
      return NextResponse.json({ error: message, job: failed }, { status: 502 });
    }
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not run AI research" }, { status: 500 });
  }
}
