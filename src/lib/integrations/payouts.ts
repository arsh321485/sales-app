/**
 * Payout rail: Stripe Connect transfers when configured; otherwise manual bank batch.
 * Env: STRIPE_SECRET_KEY (optional), WISE_API_TOKEN + WISE_PROFILE_ID (optional)
 */

import { prisma } from "@/lib/db";

export function payoutProvider(): "stripe" | "wise" | "manual" {
  if (process.env.STRIPE_SECRET_KEY?.trim()) return "stripe";
  if (process.env.WISE_API_TOKEN?.trim() && process.env.WISE_PROFILE_ID?.trim()) {
    return "wise";
  }
  return "manual";
}

export function payoutsConfigured() {
  return payoutProvider() !== "manual";
}

async function stripeTransfer(opts: {
  amountUsd: number;
  destination: string;
  idempotencyKey: string;
  description: string;
}): Promise<{ ref: string }> {
  const key = process.env.STRIPE_SECRET_KEY!;
  const amountCents = Math.round(opts.amountUsd * 100);
  const body = new URLSearchParams();
  body.set("amount", String(amountCents));
  body.set("currency", "usd");
  body.set("destination", opts.destination);
  body.set("description", opts.description);
  const res = await fetch("https://api.stripe.com/v1/transfers", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": opts.idempotencyKey,
    },
    body,
  });
  const data = (await res.json()) as { id?: string; error?: { message?: string } };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || `Stripe transfer failed (${res.status})`);
  }
  return { ref: data.id };
}

async function wiseTransfer(opts: {
  amountUsd: number;
  iban: string;
  accountName: string;
  reference: string;
}): Promise<{ ref: string }> {
  const token = process.env.WISE_API_TOKEN!;
  const profileId = process.env.WISE_PROFILE_ID!;
  const base = process.env.WISE_API_BASE || "https://api.wise.com";

  const quoteRes = await fetch(
    `${base}/v3/profiles/${profileId}/quotes`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sourceCurrency: "USD",
        targetCurrency: process.env.WISE_TARGET_CURRENCY || "USD",
        sourceAmount: opts.amountUsd,
      }),
    },
  );
  const quote = (await quoteRes.json()) as { id?: string; error?: string; errors?: { message?: string }[] };
  if (!quoteRes.ok || !quote.id) {
    throw new Error(
      quote.error || quote.errors?.[0]?.message || `Wise quote failed (${quoteRes.status})`,
    );
  }

  const recipientRes = await fetch(`${base}/v1/accounts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      currency: process.env.WISE_TARGET_CURRENCY || "USD",
      type: "iban",
      profile: Number(profileId),
      accountHolderName: opts.accountName,
      details: { IBAN: opts.iban },
    }),
  });
  const recipient = (await recipientRes.json()) as {
    id?: number;
    error?: string;
    errors?: { message?: string }[];
  };
  if (!recipientRes.ok || recipient.id == null) {
    throw new Error(
      recipient.error ||
        recipient.errors?.[0]?.message ||
        `Wise recipient failed (${recipientRes.status})`,
    );
  }

  const transferRes = await fetch(`${base}/v1/transfers`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      targetAccount: recipient.id,
      quoteUuid: quote.id,
      customerTransactionId: opts.reference,
      details: { reference: opts.reference.slice(0, 10) },
    }),
  });
  const transfer = (await transferRes.json()) as {
    id?: number;
    error?: string;
    errors?: { message?: string }[];
  };
  if (!transferRes.ok || transfer.id == null) {
    throw new Error(
      transfer.error ||
        transfer.errors?.[0]?.message ||
        `Wise transfer failed (${transferRes.status})`,
    );
  }
  return { ref: String(transfer.id) };
}

export async function createAndRunPayoutBatch(opts: {
  createdById: string;
  label?: string;
  deliverableIds?: string[];
}): Promise<{
  batchId: string;
  status: string;
  totalUsd: number;
  sellerCount: number;
  provider: string;
  error?: string;
}> {
  const provider = payoutProvider();
  const where = opts.deliverableIds?.length
    ? { id: { in: opts.deliverableIds }, status: "approved" as const }
    : { status: "approved" as const };

  const rows = await prisma.deliverable.findMany({
    where,
    include: { seller: true },
  });

  // Only pay sellers with verified KYU
  const eligible = rows.filter((r) => r.seller.kyuStatus === "verified");
  const held = rows.filter((r) => r.seller.kyuStatus !== "verified");

  for (const h of held) {
    await prisma.deliverable.update({
      where: { id: h.id },
      data: { status: "on_hold_kyu" },
    });
  }

  const bySeller = new Map<string, typeof eligible>();
  for (const r of eligible) {
    const list = bySeller.get(r.sellerId) ?? [];
    list.push(r);
    bySeller.set(r.sellerId, list);
  }

  const totalUsd = eligible.reduce((s, r) => s + r.amountUsd, 0);
  const batch = await prisma.payoutBatch.create({
    data: {
      label: opts.label || `Payout ${new Date().toISOString().slice(0, 10)}`,
      status: "processing",
      provider,
      totalUsd,
      sellerCount: bySeller.size,
      createdById: opts.createdById,
    },
  });

  await prisma.deliverable.updateMany({
    where: { id: { in: eligible.map((r) => r.id) } },
    data: { payoutBatchId: batch.id },
  });

  const refs: string[] = [];
  const errors: string[] = [];

  for (const [sellerId, list] of bySeller) {
    const seller = list[0].seller;
    const amount = list.reduce((s, r) => s + r.amountUsd, 0);
    const idem = `batch_${batch.id}_${sellerId}`;
    try {
      let ref = `manual_${idem}`;
      if (provider === "stripe") {
        if (!seller.stripeConnectId) {
          throw new Error(`${seller.email}: missing stripeConnectId`);
        }
        const t = await stripeTransfer({
          amountUsd: amount,
          destination: seller.stripeConnectId,
          idempotencyKey: idem,
          description: `customerchi payout ${batch.id}`,
        });
        ref = t.ref;
      } else if (provider === "wise") {
        if (!seller.bankIban || !seller.bankAccountName) {
          throw new Error(`${seller.email}: missing bank IBAN / account name`);
        }
        const t = await wiseTransfer({
          amountUsd: amount,
          iban: seller.bankIban,
          accountName: seller.bankAccountName,
          reference: idem.slice(0, 30),
        });
        ref = t.ref;
      }
      refs.push(ref);
      await prisma.deliverable.updateMany({
        where: { id: { in: list.map((r) => r.id) } },
        data: {
          status: provider === "manual" ? "approved" : "paid",
          paidAt: provider === "manual" ? null : new Date(),
          payoutRef: ref,
          payoutBatchId: batch.id,
        },
      });
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }

  if (provider === "manual" && errors.length === 0) {
    // Manual: stay approved, batch ready for bank file / Mark paid
    const updated = await prisma.payoutBatch.update({
      where: { id: batch.id },
      data: {
        status: "processing",
        providerRef: refs.join(",") || null,
      },
    });
    return {
      batchId: updated.id,
      status: updated.status,
      totalUsd,
      sellerCount: bySeller.size,
      provider,
    };
  }

  const failed = errors.length > 0 && refs.length === 0;
  const updated = await prisma.payoutBatch.update({
    where: { id: batch.id },
    data: {
      status: failed ? "failed" : provider === "manual" ? "processing" : "paid",
      providerRef: refs.join(",") || null,
      errorDetail: errors.length ? errors.join("; ") : null,
      paidAt: failed || provider === "manual" ? null : new Date(),
    },
  });

  return {
    batchId: updated.id,
    status: updated.status,
    totalUsd,
    sellerCount: bySeller.size,
    provider,
    error: errors.length ? errors.join("; ") : undefined,
  };
}

export async function markBatchPaid(batchId: string, providerRef?: string) {
  const batch = await prisma.payoutBatch.update({
    where: { id: batchId },
    data: {
      status: "paid",
      paidAt: new Date(),
      providerRef: providerRef || undefined,
    },
  });
  await prisma.deliverable.updateMany({
    where: { payoutBatchId: batchId, status: { in: ["approved", "on_hold_kyu"] } },
    data: { status: "paid", paidAt: new Date(), payoutRef: providerRef || batch.providerRef },
  });
  // Also pay approved ones already linked
  await prisma.deliverable.updateMany({
    where: { payoutBatchId: batchId, status: "approved" },
    data: { status: "paid", paidAt: new Date() },
  });
  return batch;
}
