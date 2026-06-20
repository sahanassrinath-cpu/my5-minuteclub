import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getChallengeResults } from "@/lib/challenge.functions";
import { AppShell } from "@/components/app/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, X, Minus, Loader2, Clock, Target, Trophy } from "lucide-react";

export const Route = createFileRoute("/_authenticated/results/$challengeId")({
  component: ResultsPage,
});

function ResultsPage() {
  const { challengeId } = Route.useParams();
  const fetchResults = useServerFn(getChallengeResults);
  const q = useQuery({
    queryKey: ["challenge-results", challengeId],
    queryFn: () => fetchResults({ data: { challengeId } }),
  });

  if (q.isLoading || !q.data) {
    return (
      <AppShell>
        <div className="flex h-[80vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const r = q.data;
  const mm = String(Math.floor(r.timeTakenSeconds / 60)).padStart(2, "0");
  const ss = String(r.timeTakenSeconds % 60).padStart(2, "0");
  const total = r.questions.length || 6;
  const accuracy = total > 0 ? Math.round((r.correct / total) * 100) : 0;
  const pointsEarned = r.score;
  const tone =
    r.score >= 5 ? "from-success to-emerald-400" : r.score >= 3 ? "from-primary to-accent" : "from-accent to-destructive";

  return (
    <AppShell>
      <header className={`bg-gradient-to-br ${tone} px-5 pt-12 pb-12 text-center text-white`}>
        <p className="text-sm font-medium text-white/80">Today's score</p>
        <p className="mt-3 font-display text-7xl font-extrabold leading-none">
          {r.score}
          <span className="text-3xl text-white/70">/{total}</span>
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Trophy className="h-3.5 w-3.5" /> +{pointsEarned} pts
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Target className="h-3.5 w-3.5" /> {accuracy}%
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Clock className="h-3.5 w-3.5" /> {Number(mm)}m {ss}s
          </span>
        </div>
      </header>

      <div className="-mt-6 space-y-4 px-5">
        <div className="grid grid-cols-3 gap-2">
          <SummaryStat icon={Check} label="Correct" value={r.correct} tone="bg-emerald-50 text-emerald-600" />
          <SummaryStat icon={X} label="Incorrect" value={r.incorrect} tone="bg-rose-50 text-rose-600" />
          <SummaryStat icon={Minus} label="Skipped" value={r.skipped} tone="bg-slate-100 text-slate-600" />
        </div>

        <h2 className="mt-2 font-display text-lg font-bold">Answer review</h2>
        <div className="space-y-3">
          {r.questions.map((q) => (
            <Card key={q.index} className="rounded-2xl border-none p-4 shadow-sm">
              <div className="flex items-center gap-2">
                {q.isCorrect ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-600">
                    <Check className="h-3.5 w-3.5" /> Correct
                  </span>
                ) : q.selectedAnswer === null ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                    <Minus className="h-3.5 w-3.5" /> Skipped
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600">
                    <X className="h-3.5 w-3.5" /> Incorrect
                  </span>
                )}
                <span className="text-xs font-semibold text-muted-foreground">Question {q.index + 1}</span>
              </div>
              <p className="mt-2 text-sm font-semibold leading-snug">{q.question}</p>

              <div className="mt-3 space-y-2">
                <div className="rounded-xl bg-muted/40 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Your answer</p>
                  <p
                    className={`mt-0.5 text-sm font-medium ${
                      q.selectedAnswer === null
                        ? "text-slate-500 italic"
                        : q.isCorrect
                          ? "text-emerald-700"
                          : "text-rose-700"
                    }`}
                  >
                    {q.selectedAnswer ?? "Not answered"}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700/80">Correct answer</p>
                  <p className="mt-0.5 text-sm font-medium text-emerald-700">{q.correctAnswer}</p>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-foreground/80">
                <span className="font-semibold">Explanation: </span>
                {q.explanation}
              </p>
            </Card>
          ))}
        </div>

        <Button asChild className="mt-4 h-12 w-full rounded-2xl text-base font-semibold">
          <Link to="/home">Back to home</Link>
        </Button>
      </div>
    </AppShell>
  );
}

function SummaryStat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Check;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <Card className="rounded-2xl border-none p-3 text-center shadow-sm">
      <div className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-2 font-display text-xl font-bold">{value}</p>
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
    </Card>
  );
}