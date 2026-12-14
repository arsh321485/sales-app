import { startOfDay, endOfDay, startOfISOWeek, endOfISOWeek } from "date-fns";
import { prisma } from "@/lib/db";

export const GOAL_METRICS = [
  "prospects_worked",
  "linkedin_pages",
  "discovery_calls",
  "demos",
  "signups",
] as const;

export type GoalMetric = (typeof GOAL_METRICS)[number];

export function periodRange(
  period: "day" | "week",
  at = new Date(),
): { start: Date; end: Date } {
  if (period === "day") {
    return { start: startOfDay(at), end: endOfDay(at) };
  }
  return { start: startOfISOWeek(at), end: endOfISOWeek(at) };
}

/** Live counts for a seller — used by Today and admin task progress. */
export async function countSellerMetric(
  sellerId: string,
  metric: string,
  start: Date,
  end: Date,
  productId?: string | null,
): Promise<number> {
  switch (metric) {
    case "prospects_worked": {
      return prisma.lead.count({
        where: {
          ownerId: sellerId,
          isDeleted: false,
          updatedAt: { gte: start, lte: end },
          ...(productId ? { productId } : {}),
        },
      });
    }
    case "linkedin_pages": {
      return prisma.lead.count({
        where: {
          ownerId: sellerId,
          isDeleted: false,
          updatedAt: { gte: start, lte: end },
          organization: { linkedinCompanyUrl: { not: null } },
          ...(productId ? { productId } : {}),
        },
      });
    }
    case "discovery_calls": {
      return prisma.meeting.count({
        where: {
          scheduledAt: { gte: start, lte: end },
          OR: [
            { ownerId: sellerId },
            {
              lead: {
                ownerId: sellerId,
                ...(productId ? { productId } : {}),
              },
            },
          ],
        },
      });
    }
    case "demos": {
      return prisma.demo.count({
        where: {
          scheduledAt: { gte: start, lte: end },
          OR: [
            { ownerId: sellerId },
            {
              lead: {
                ownerId: sellerId,
                ...(productId ? { productId } : {}),
              },
            },
          ],
        },
      });
    }
    case "signups": {
      return prisma.deliverable.count({
        where: {
          sellerId,
          type: "signup",
          createdAt: { gte: start, lte: end },
          ...(productId ? { productId } : {}),
        },
      });
    }
    default:
      return 0;
  }
}

export function metricLabel(metric: string): string {
  switch (metric) {
    case "prospects_worked":
      return "Prospects worked";
    case "linkedin_pages":
      return "LinkedIn pages";
    case "discovery_calls":
      return "Discovery calls";
    case "demos":
      return "Demos";
    case "signups":
      return "Sign-ups";
    default:
      return metric;
  }
}

export function stepLabel(step: string | null | undefined): string {
  switch (step) {
    case "1_prospecting":
      return "1 · Prospecting";
    case "2_discovery":
      return "2 · Discovery and qualification";
    case "3_demo":
      return "3 · Demo";
    case "4_proposal":
      return "4 · Proposal";
    default:
      return step || "Task";
  }
}
