import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const COMPANIES = [
  {
    orgName: "Halden Freight",
    city: "Rotterdam",
    country: "Netherlands",
    industry: "Logistics and transport",
    employeeCount: 1200,
    websiteDomain: "haldenfreight.example",
    description:
      "Freight forwarder with operations across Europe and the Gulf. Recently opened a regional hub and is hiring for IT security roles.",
    whyNeed:
      "New regional hub means new systems to secure, and they are hiring security staff.",
    mandate: "EU NIS2 Directive Art. 21(2)(e) · Vulnerability handling and disclosure",
    compliance: "ISO/IEC 27001:2022 Annex A 8.8 · Management of technical vulnerabilities",
    contact: "Sara Malik",
    cycleStep: "2_discovery",
  },
  {
    orgName: "Corvane Health",
    city: "Dubai",
    country: "United Arab Emirates",
    industry: "Healthcare",
    employeeCount: 850,
    websiteDomain: "corvanehealth.example",
    description: "Regional healthcare network expanding digital patient services.",
    whyNeed: "New digital services need vulnerability management before go-live.",
    mandate: "UAE PDPL · Security of processing",
    compliance: "ISO/IEC 27001:2022 Annex A 8.8",
    contact: "Dr Lina Haddad",
    cycleStep: "2_discovery",
  },
  {
    orgName: "Brightmoor Bank",
    city: "Manama",
    country: "Bahrain",
    industry: "Financial services",
    employeeCount: 2100,
    websiteDomain: "brightmoorbank.example",
    description: "Retail and corporate bank modernising core systems.",
    whyNeed: "Core banking upgrade requires continuous vulnerability handling.",
    mandate: "CBB cyber risk guidelines",
    compliance: "ISO/IEC 27001:2022 Annex A 8.8",
    contact: "Omar Al-Hassan",
    cycleStep: "3_demo",
  },
  {
    orgName: "Selwyn Retail Group",
    city: "Riyadh",
    country: "Saudi Arabia",
    industry: "Retail",
    employeeCount: 5400,
    websiteDomain: "selwynretail.example",
    description: "Multi-brand retailer with a new e-commerce platform.",
    whyNeed: "E-commerce launch needs vulnerability disclosure process.",
    mandate: "NDMO cloud control requirements",
    compliance: "ISO/IEC 27001:2022 Annex A 8.8",
    contact: "Noura Al-Saud",
    cycleStep: "4_proposal",
  },
  {
    orgName: "Oryx Telecom",
    city: "Manama",
    country: "Bahrain",
    industry: "Telecommunications",
    employeeCount: 980,
    websiteDomain: "oryxtelecom.example",
    description: "Telecom operator rolling out 5G enterprise services.",
    whyNeed: "5G edge services expand attack surface.",
    mandate: "TRA cybersecurity framework",
    compliance: "ISO/IEC 27001:2022 Annex A 8.8",
    contact: "Faisal Rahimi",
    cycleStep: "1_prospecting",
  },
];

async function main() {
  const sellerEmail = process.argv[2];
  const seller = sellerEmail
    ? await prisma.user.findUnique({ where: { email: sellerEmail } })
    : await prisma.user.findFirst({
        where: { role: "Seller", emailVerified: true },
        orderBy: { createdAt: "desc" },
      });
  if (!seller) throw new Error("No seller found");

  const product =
    (await prisma.product.findFirst({ where: { code: "VF" } })) ||
    (await prisma.product.findFirst({ where: { isActive: true } }));
  if (!product) throw new Error("No product");

  let created = 0;
  for (const c of COMPANIES) {
    let org = await prisma.organization.findFirst({
      where: { orgName: c.orgName },
    });
    if (!org) {
      org = await prisma.organization.create({
        data: {
          orgName: c.orgName,
          city: c.city,
          country: c.country,
          industry: c.industry,
          employeeCount: c.employeeCount,
          websiteDomain: c.websiteDomain,
          description: c.description,
        },
      });
    }

    let contact = await prisma.contact.findFirst({
      where: { organizationId: org.id, fullName: c.contact },
    });
    if (!contact) {
      contact = await prisma.contact.create({
        data: {
          organizationId: org.id,
          fullName: c.contact,
          designation: "Decision maker",
        },
      });
    }

    const existing = await prisma.lead.findFirst({
      where: {
        organizationId: org.id,
        productId: product.id,
        ownerId: seller.id,
        isDeleted: false,
      },
    });
    if (existing) continue;

    const fresh = await prisma.product.update({
      where: { id: product.id },
      data: { nextNumber: { increment: 1 } },
    });
    const leadCode = `${product.code}${String(fresh.nextNumber - 1).padStart(3, "0")}-${Date.now().toString(36).slice(-4)}`;

    await prisma.lead.create({
      data: {
        leadCode,
        organizationId: org.id,
        productId: product.id,
        contactId: contact.id,
        ownerId: seller.id,
        status: "Open",
        salesStage: "Engaged",
        cycleStep: c.cycleStep,
        workList: "Prospect",
        researchSummary: c.description,
        whyTheyNeedIt: c.whyNeed,
        regulatorMandate: c.mandate,
        complianceReq: c.compliance,
      },
    });
    created += 1;
    console.log("created", leadCode, c.orgName);
  }

  console.log({ seller: seller.email, product: product.code, created });
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
