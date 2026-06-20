import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getOrStartTodayChallenge, submitChallenge } from "@/lib/challenge.functions";
import { AppShell } from "@/components/app/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export const Route = createFileRoute("/_authenticated/quiz")({
  component: QuizPage,
});

const TOTAL_SECONDS = 300;

function QuizPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const startFn = useServerFn(getOrStartTodayChallenge);
  const submitFn = useServerFn(submitChallenge);

  const challengeQ = useQuery({ queryKey: ["today-challenge"], queryFn: () => startFn(), staleTime: 60_000 });

  const [index, setIndex] = useState(0);
  const [answerIndexes, setAnswerIndexes] = useState<Array<number | null>>(() => Array(6).fill(null));
  const submittedRef = useRef(false);
  const answersRef = useRef<Array<number | null>>(Array(6).fill(null));

  const startedAtMs = useMemo(() => {
    if (challengeQ.data?.status === "ready") return Date.parse(challengeQ.data.startedAt);
    return null;
  }, [challengeQ.data]);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const elapsed = startedAtMs ? Math.max(0, Math.floor((now - startedAtMs) / 1000)) : 0;
  const remaining = Math.max(0, TOTAL_SECONDS - elapsed);

  const submitMut = useMutation({
    mutationFn: (payload: { challengeId: string; answers: Array<string | null>; timeTakenSeconds: number }) =>
      submitFn({ data: payload }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["today-challenge"] });
      navigate({ to: "/results/$challengeId", params: { challengeId: data.challengeId }, replace: true });
    },
    onError: () => {
      submittedRef.current = false;
    },
  });

  // Auto-redirect if already completed
  useEffect(() => {
    if (challengeQ.data?.status === "completed") {
      navigate({
        to: "/results/$challengeId",
        params: { challengeId: challengeQ.data.challengeId },
        replace: true,
      });
    }
  }, [challengeQ.data, navigate]);

  const buildAnswers = useCallback(
    (indexes: Array<number | null>) => {
      if (challengeQ.data?.status !== "ready") return [];
      return challengeQ.data.questions.map((question, questionIndex) => {
        const optionIndex = indexes[questionIndex];
        return optionIndex === null || optionIndex === undefined ? null : question.options[optionIndex] ?? null;
      });
    },
    [challengeQ.data],
  );

  // Auto-submit on timeout
  useEffect(() => {
    if (!challengeQ.data || challengeQ.data.status !== "ready") return;
    if (submittedRef.current) return;
    if (remaining <= 0) {
      submittedRef.current = true;
      submitMut.mutate({
        challengeId: challengeQ.data.challengeId,
        answers: buildAnswers(answersRef.current),
        timeTakenSeconds: TOTAL_SECONDS,
      });
    }
  }, [remaining, challengeQ.data, submitMut, buildAnswers]);

  if (challengeQ.isLoading || !challengeQ.data) {
    return (
      <AppShell hideNav>
        <div className="flex h-screen items-center justify-center">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
            <p className="mt-3 text-sm text-muted-foreground">Preparing your 6 questions…</p>
          </div>
        </div>
      </AppShell>
    );
  }

  if (challengeQ.data.status === "completed") {
    return null;
  }

  const questions = challengeQ.data.questions;
  const current = questions[index];
  const locked = submitMut.isPending || remaining <= 0;
  const isLast = index === questions.length - 1;

  function pick(optionIndex: number) {
    if (locked) return;
    if (answerIndexes[index] !== null) return; // already answered, ignore

    const nextAnswers = [...answerIndexes];
    nextAnswers[index] = optionIndex;
    answersRef.current = nextAnswers;
    setAnswerIndexes(nextAnswers);

    if (isLast) {
      if (submittedRef.current) return;
      submittedRef.current = true;
      submitMut.mutate({
        challengeId: challengeQ.data!.challengeId,
        answers: buildAnswers(nextAnswers),
        timeTakenSeconds: Math.min(TOTAL_SECONDS, elapsed),
      });
    } else {
      // brief visual confirmation before advancing
      setTimeout(() => setIndex((i) => (i === index ? i + 1 : i)), 220);
    }
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const lowTime = remaining <= 30;

  return (
    <AppShell hideNav>
      <header className="sticky top-0 z-10 border-b border-border bg-card/95 px-5 py-4 backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-muted-foreground">
            Question {index + 1} of {questions.length}
          </div>
          <div
            className={`rounded-full px-3 py-1 font-display text-base font-bold tabular-nums ${
              lowTime ? "bg-destructive/10 text-destructive animate-pulse" : "bg-primary/10 text-primary"
            }`}
          >
            {mm}:{ss}
          </div>
        </div>
        <div className="mt-3 flex gap-1.5">
          {questions.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i < index ? "bg-success" : i === index ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>
      </header>

      <div className="px-5 pt-6">
        <Card className="rounded-3xl border-none p-6 shadow-sm">
          <h2 className="font-display text-xl font-bold leading-snug">{current.question}</h2>
        </Card>

        <div className="mt-5 space-y-3">
          {current.options.map((opt, i) => {
            const selected = answerIndexes[index] === i;
            return (
              <button
                key={i}
                type="button"
                onClick={() => pick(i)}
                disabled={locked || answerIndexes[index] !== null}
                className={`flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-4 text-left transition-all ${
                  selected
                    ? "border-primary bg-primary/5 scale-[0.99]"
                    : "border-border hover:border-primary/40 hover:-translate-y-0.5"
                } ${locked ? "opacity-60" : ""}`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display font-bold ${
                    selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="text-base font-medium">{opt}</span>
                {selected && <CheckCircle2 className="ml-auto h-5 w-5 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>

        {submitMut.isPending && (
          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Submitting your answers…
          </div>
        )}

        {submitMut.isError && (
          <div className="mt-6 rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
            <p>Could not submit just now.</p>
            <Button
              onClick={() => {
                if (!challengeQ.data || challengeQ.data.status !== "ready" || submitMut.isPending) return;
                submittedRef.current = true;
                submitMut.mutate({
                  challengeId: challengeQ.data.challengeId,
                  answers: buildAnswers(answersRef.current),
                  timeTakenSeconds: Math.min(TOTAL_SECONDS, elapsed),
                });
              }}
              className="mt-3 h-11 w-full rounded-xl"
            >
              Retry
            </Button>
          </div>
        )}

        <div className="pb-8" />
      </div>
    </AppShell>
  );
}