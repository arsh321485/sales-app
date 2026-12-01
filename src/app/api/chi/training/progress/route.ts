import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";
import { QUIZ_PASS_MARK } from "@/lib/customerchi";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const certificationId = String(body.certificationId ?? "");
  if (!isMongoObjectId(certificationId)) {
    return NextResponse.json({ error: "Invalid certification" }, { status: 400 });
  }

  const cert = await prisma.sellerCertification.findFirst({
    where: { id: certificationId, userId: user.id },
    include: { product: { include: { trainingModules: true } } },
  });
  if (!cert) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (body.action === "complete_module") {
    const next = Math.min(cert.modulesDone + 1, cert.product.trainingModules.length - 1);
    const updated = await prisma.sellerCertification.update({
      where: { id: cert.id },
      data: { modulesDone: next },
    });
    return NextResponse.json({ ok: true, modulesDone: updated.modulesDone });
  }

  if (body.action === "quiz") {
    const quiz = cert.product.trainingModules.find((m) => m.slug === "quiz");
    if (!quiz?.quizJson) {
      return NextResponse.json({ error: "Quiz not configured" }, { status: 400 });
    }
    const questions = JSON.parse(quiz.quizJson) as Array<{ answer: number }>;
    const answers = Array.isArray(body.answers) ? body.answers.map(Number) : [];
    let score = 0;
    questions.forEach((q, i) => {
      if (answers[i] === q.answer) score += 1;
    });
    const passed = score >= QUIZ_PASS_MARK;
    await prisma.sellerCertification.update({
      where: { id: cert.id },
      data: {
        quizScore: score,
        modulesDone: cert.product.trainingModules.length,
        status: passed ? "certified" : "in_training",
        certifiedAt: passed ? new Date() : null,
      },
    });
    return NextResponse.json({ ok: true, score, passed });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
