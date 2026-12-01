"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { QUIZ_PASS_MARK } from "@/lib/customerchi";

type Q = { q: string; options: string[]; answer: number };

type ModuleRow = {
  id: string;
  order: number;
  slug: string;
  title: string;
  bodyMarkdown: string | null;
  quizJson: string | null;
};

function renderMarkdownLite(md: string) {
  const lines = md.split("\n");
  const nodes: ReactNode[] = [];
  let listItems: string[] = [];
  let tableRows: string[][] = [];

  function flushList() {
    if (!listItems.length) return;
    nodes.push(
      <ul key={`ul-${nodes.length}`} className="my-2 list-disc space-y-1 pl-5">
        {listItems.map((t, i) => (
          <li key={i}>{formatInline(t)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  }

  function flushTable() {
    if (!tableRows.length) return;
    const [header, ...rest] = tableRows.filter((r) => !r.every((c) => /^-+$/.test(c)));
    nodes.push(
      <div key={`tbl-${nodes.length}`} className="my-3 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr>
              {header.map((c, i) => (
                <th key={i} className="border border-[#E7E2E3] bg-[#FEF3DD] px-2 py-1.5">
                  {formatInline(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rest.map((row, ri) => (
              <tr key={ri}>
                {row.map((c, ci) => (
                  <td key={ci} className="border border-[#E7E2E3] px-2 py-1.5 align-top">
                    {formatInline(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
    );
    tableRows = [];
  }

  function formatInline(text: string) {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((p, i) =>
      p.startsWith("**") && p.endsWith("**") ? (
        <strong key={i}>{p.slice(2, -2)}</strong>
      ) : (
        <span key={i}>{p}</span>
      ),
    );
  }

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.trim().startsWith("|")) {
      flushList();
      tableRows.push(
        line
          .split("|")
          .slice(1, -1)
          .map((c) => c.trim()),
      );
      continue;
    }
    flushTable();

    if (line.trim().startsWith("- ")) {
      listItems.push(line.trim().slice(2));
      continue;
    }
    flushList();

    if (line.startsWith("### ")) {
      nodes.push(
        <h4 key={`h4-${nodes.length}`} className="mt-4 text-base font-bold">
          {line.slice(4)}
        </h4>,
      );
    } else if (line.startsWith("## ")) {
      nodes.push(
        <h3 key={`h3-${nodes.length}`} className="mt-2 text-lg font-bold">
          {line.slice(3)}
        </h3>,
      );
    } else if (line.trim() === "") {
      nodes.push(<div key={`sp-${nodes.length}`} className="h-2" />);
    } else if (/^\d+\.\s/.test(line.trim())) {
      nodes.push(
        <p key={`p-${nodes.length}`} className="my-1 text-[15px] leading-relaxed text-[#3D383A]">
          {formatInline(line.trim())}
        </p>,
      );
    } else {
      nodes.push(
        <p key={`p-${nodes.length}`} className="my-1 text-[15px] leading-relaxed text-[#3D383A]">
          {formatInline(line)}
        </p>,
      );
    }
  }
  flushList();
  flushTable();
  return nodes;
}

export function TrainingActions({
  certificationId,
  productId,
  status,
  modulesDone,
  modules,
}: {
  certificationId: string;
  productId: string;
  status: string;
  modulesDone: number;
  modules: ModuleRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [lessonOpen, setLessonOpen] = useState(modulesDone === 0);
  const [quizOpen, setQuizOpen] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const moduleCount = modules.length;
  const current = useMemo(
    () => modules.find((m) => m.order === modulesDone + 1) ?? null,
    [modules, modulesDone],
  );
  const quizModule = modules.find((m) => m.slug === "quiz") ?? null;
  const questions: Q[] = quizModule?.quizJson
    ? (JSON.parse(quizModule.quizJson) as Q[])
    : [];

  async function completeNext() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/chi/training/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificationId, productId, action: "complete_module" }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error ?? "Failed");
      return;
    }
    setLessonOpen(true);
    setQuizOpen(false);
    router.refresh();
  }

  async function submitQuiz() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/chi/training/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        certificationId,
        productId,
        action: "quiz",
        answers,
        quizModuleId: quizModule?.id,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error ?? "Failed");
      return;
    }
    setMsg(
      data.passed
        ? `Passed ${data.score}/5 — product certified. Go to check-in.`
        : `Score ${data.score}/5 — need ${QUIZ_PASS_MARK}. Retake when ready.`,
    );
    router.refresh();
  }

  if (status === "certified") {
    return (
      <p className="mt-4 text-sm text-emerald-800">
        Certified.{" "}
        <a href="/check-in" className="font-semibold underline">
          Go to check in
        </a>
      </p>
    );
  }

  const onQuiz = current?.slug === "quiz";

  return (
    <div className="mt-4 space-y-3">
      {current && !onQuiz ? (
        <div className="rounded-[3px] border border-[var(--blue)] bg-[#F3F6FC] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--blue)]">
              Current lesson · {current.title}
            </p>
            <button
              type="button"
              className="text-sm font-semibold text-[var(--blue)]"
              onClick={() => setLessonOpen((v) => !v)}
            >
              {lessonOpen ? "Hide lesson" : "Start / show lesson"}
            </button>
          </div>
          {lessonOpen && current.bodyMarkdown ? (
            <div className="mt-3 border-t border-[#D7E0F2] pt-3">
              {renderMarkdownLite(current.bodyMarkdown)}
            </div>
          ) : null}
          {lessonOpen && !current.bodyMarkdown ? (
            <p className="mt-3 text-sm text-[#5C5557]">
              Lesson content is missing for this module. Ask an admin to refresh training
              content.
            </p>
          ) : null}
        </div>
      ) : null}

      {modulesDone < moduleCount - 1 ? (
        <button
          type="button"
          disabled={busy || (Boolean(current?.bodyMarkdown) && !lessonOpen)}
          onClick={() => void completeNext()}
          className="chi-btn-primary disabled:opacity-50"
        >
          Mark “{current?.title ?? "module"}” complete
        </button>
      ) : (
        <button
          type="button"
          className="chi-btn-accent"
          onClick={() => setQuizOpen(true)}
        >
          Take certification quiz
        </button>
      )}

      {quizOpen || onQuiz ? (
        <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--pink-soft)] p-4">
          <p className="text-sm font-semibold">
            Certification quiz · pass {QUIZ_PASS_MARK} of {questions.length || 5}
          </p>
          {questions.length === 0 ? (
            <p className="text-sm text-[#5C5557]">
              Quiz questions are not loaded. Ask an admin to refresh training content.
            </p>
          ) : (
            questions.map((q, qi) => (
              <div key={qi}>
                <p className="text-sm font-medium">
                  {qi + 1}. {q.q}
                </p>
                <div className="mt-2 space-y-1">
                  {q.options.map((opt, oi) => (
                    <label key={oi} className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`q${qi}`}
                        checked={answers[qi] === oi}
                        onChange={() => {
                          const next = [...answers];
                          next[qi] = oi;
                          setAnswers(next);
                        }}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>
            ))
          )}
          <button
            type="button"
            disabled={busy || answers.length < questions.length}
            onClick={() => void submitQuiz()}
            className="chi-btn-primary disabled:opacity-50"
          >
            Submit quiz
          </button>
        </div>
      ) : null}
      {msg ? <p className="text-sm">{msg}</p> : null}
    </div>
  );
}
