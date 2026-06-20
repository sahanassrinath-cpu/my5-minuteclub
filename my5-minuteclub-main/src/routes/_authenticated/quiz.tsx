import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  expireBonusChallenge,
  getOrStartTodayChallenge,
  submitBonusChallenge,
  submitChallenge,
  type BonusUnlock,
} from "@/lib/challenge.functions";
import { AppShell } from "@/components/app/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Clock, Loader2, Sparkles, Trophy } from "lucide-react";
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
  const submitBonusFn = useServerFn(submitBonusChallenge);
  const expireBonusFn = useServerFn(expireBonusChallenge);

  const challengeQ = useQuery({
    queryKey: ["today-challenge"],
    queryFn: () => startFn(),
    staleTime: 60_000,
  });

  const [index, setIndex] = useState(0);
  const [answerIndexes, setAnswerIndexes] = useState<Array<number | null>>(() =>
    Array(6).fill(null),
  );
  const submittedRef = useRef(false);
  const answersRef = useRef<Array<number | null>>(Array(6).fill(null));
  const [bonusUnlock, setBonusUnlock] = useState<BonusUnlock | null>(null);
  const [bonusChallengeId, setBonusChallengeId] = useState<string | null>(null);
  const [bonusAnswer, setBonusAnswer] = useState<string | null>(null);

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
    mutationFn: (payload: {
      challengeId: string;
      answers: Array<string | null>;
      timeTakenSeconds: number;
    }) => submitFn({ data: payload }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      if (data.bonus) {
        setBonusUnlock(data.bonus);
        setBonusChallengeId(data.challengeId);
        return;
      }
      qc.invalidateQueries({ queryKey: ["today-challenge"] });
      navigate({
        to: "/results/$challengeId",
        params: { challengeId: data.challengeId },
        replace: true,
      });
    },
    onError: () => {
      submittedRef.current = false;
    },
  });

  const submitBonusMut = useMutation({
    mutationFn: (payload: {
      challengeId: string;
      selectedAnswer: string;
      submittedBeforeTimeout: boolean;
    }) => submitBonusFn({ data: payload }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["challenge-results", data.challengeId] });
      navigate({
        to: "/results/$challengeId",
        params: { challengeId: data.challengeId },
        replace: true,
      });
    },
  });

  const expireBonusMut = useMutation({
    mutationFn: (payload: { challengeId: string }) => expireBonusFn({ data: payload }),
    onSettled: (_data, _error, variables) => {
      qc.invalidateQueries({ queryKey: ["challenge-results", variables.challengeId] });
      navigate({
        to: "/results/$challengeId",
        params: { challengeId: variables.challengeId },
        replace: true,
      });
    },
  });

  // Auto-redirect if already completed
  useEffect(() => {
    if (!bonusUnlock && challengeQ.data?.status === "completed") {
      navigate({
        to: "/results/$challengeId",
        params: { challengeId: challengeQ.data.challengeId },
        replace: true,
      });
    }
  }, [bonusUnlock, challengeQ.data, navigate]);

  const buildAnswers = useCallback(
    (indexes: Array<number | null>) => {
      if (challengeQ.data?.status !== "ready") return [];
      return challengeQ.data.questions.map((question, questionIndex) => {
        const optionIndex = indexes[questionIndex];
        return optionIndex === null || optionIndex === undefined
          ? null
          : (question.options[optionIndex] ?? null);
      });
    },
    [challengeQ.data],
  );

  // Auto-submit on timeout
  useEffect(() => {
    if (!challengeQ.data || challengeQ.data.status !== "ready") return;
    if (bonusUnlock) return;
    if (submittedRef.current) return;
    if (remaining <= 0) {
      submittedRef.current = true;
      submitMut.mutate({
        challengeId: challengeQ.data.challengeId,
        answers: buildAnswers(answersRef.current),
        timeTakenSeconds: TOTAL_SECONDS,
      });
    }
  }, [remaining, challengeQ.data, submitMut, buildAnswers, bonusUnlock]);

  useEffect(() => {
    if (!bonusUnlock || !bonusChallengeId || remaining > 0) return;
    if (expireBonusMut.isPending) return;
    expireBonusMut.mutate({ challengeId: bonusChallengeId });
  }, [bonusChallengeId, bonusUnlock, expireBonusMut, remaining]);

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

  if (challengeQ.data.status === "completed" && !bonusUnlock) {
    return null;
  }

  const questions = challengeQ.data.status === "ready" ? challengeQ.data.questions : [];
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

  if (bonusUnlock) {
    const bonusMinutes = Math.floor(remaining / 60);
    const bonusSeconds = remaining % 60;
    const bonusLocked = submitBonusMut.isPending || remaining <= 0 || bonusAnswer !== null;

    function pickBonus(option: string) {
      if (bonusLocked || !bonusChallengeId) return;
      setBonusAnswer(option);
      submitBonusMut.mutate({
        challengeId: bonusChallengeId,
        selectedAnswer: option,
        submittedBeforeTimeout: remaining > 0,
      });
    }

    return (
      <AppShell hideNav>
        <header className="sticky top-0 z-10 border-b border-border bg-card/95 px-5 py-4 backdrop-blur">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4" />
              Bonus Puzzle
            </div>
            <div
              className={`rounded-full px-3 py-1 font-display text-base font-bold tabular-nums ${
                lowTime
                  ? "bg-destructive/10 text-destructive animate-pulse"
                  : "bg-primary/10 text-primary"
              }`}
            >
              {mm}:{ss}
            </div>
          </div>
        </header>

        <div className="px-5 pt-6">
          <Card className="rounded-3xl border-none bg-gradient-to-br from-amber-50 to-emerald-50 p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-sm">
              <Trophy className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold">🎉 Perfect Score!</h1>
            <p className="mt-2 text-base font-semibold">🌟 Bonus Puzzle Unlocked!</p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-white/80 px-4 py-2 text-sm font-bold text-foreground shadow-sm">
              <Clock className="h-4 w-4 text-primary" />
              Time Remaining: {bonusMinutes} Minutes {bonusSeconds} Seconds
            </div>
            <p className="mt-4 text-sm leading-relaxed text-foreground/75">
              Complete the Bonus Puzzle before time runs out to earn extra points.
            </p>
            <p className="mt-3 text-sm font-bold text-emerald-700">
              Correct answer: +{bonusUnlock.bonusPointsPossible} bonus{" "}
              {bonusUnlock.bonusPointsPossible === 1 ? "point" : "points"}
            </p>
          </Card>

          <Card className="mt-5 rounded-3xl border-none p-6 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-primary">
              {bonusUnlock.challenge.type}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold">{bonusUnlock.challenge.title}</h2>
            <p className="mt-3 text-base font-semibold leading-snug">
              {bonusUnlock.challenge.prompt}
            </p>
          </Card>

          <div className="mt-5 space-y-3">
            {bonusUnlock.challenge.options.map((option, optionIndex) => {
              const selected = bonusAnswer === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => pickBonus(option)}
                  disabled={bonusLocked}
                  className={`flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-4 text-left transition-all ${
                    selected
                      ? "border-primary bg-primary/5 scale-[0.99]"
                      : "border-border hover:border-primary/40 hover:-translate-y-0.5"
                  } ${bonusLocked && !selected ? "opacity-60" : ""}`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display font-bold ${
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {String.fromCharCode(65 + optionIndex)}
                  </span>
                  <span className="text-base font-medium">{option}</span>
                  {selected && <CheckCircle2 className="ml-auto h-5 w-5 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>

          {submitBonusMut.isPending && (
            <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking your bonus answer...
            </div>
          )}

          {expireBonusMut.isPending && (
            <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Time is up. Saving final result...
            </div>
          )}

          {submitBonusMut.isError && (
            <div className="mt-6 rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
              <p>Could not submit the bonus answer just now.</p>
              <Button
                onClick={() => {
                  if (!bonusAnswer || !bonusChallengeId) return;
                  submitBonusMut.mutate({
                    challengeId: bonusChallengeId,
                    selectedAnswer: bonusAnswer,
                    submittedBeforeTimeout: remaining > 0,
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

  return (
    <AppShell hideNav>
      <header className="sticky top-0 z-10 border-b border-border bg-card/95 px-5 py-4 backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-muted-foreground">
            Question {index + 1} of {questions.length}
          </div>
          <div
            className={`rounded-full px-3 py-1 font-display text-base font-bold tabular-nums ${
              lowTime
                ? "bg-destructive/10 text-destructive animate-pulse"
                : "bg-primary/10 text-primary"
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
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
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
                if (!challengeQ.data || challengeQ.data.status !== "ready" || submitMut.isPending)
                  return;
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
