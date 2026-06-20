import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { getOrStartTodayChallenge } from "@/lib/challenge.functions";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Trophy, Flame, Star, BookOpen, Target, Loader2, Sparkles, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { istUnlockTimeUtcMs } from "@/lib/ist";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/home")({
  component: HomePage,
});

function HomePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const startFn = useServerFn(getOrStartTodayChallenge);

  const profileQ = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const startMut = useMutation({
    mutationFn: () => startFn(),
    onSuccess: (data) => {
      if (data.status === "completed") {
        navigate({ to: "/results/$challengeId", params: { challengeId: data.challengeId } });
      } else {
        navigate({ to: "/quiz" });
      }
      qc.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (err: Error) => toast.error(err.message || "Could not start the challenge."),
  });

  if (profileQ.isLoading || !profileQ.data) {
    return (
      <AppShell>
        <div className="flex h-[80vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  const p = profileQ.data;
  const today = new Date().toISOString().slice(0, 10);
  const todayIst = (() => {
    const ist = new Date(Date.now() + (5 * 60 + 30) * 60 * 1000);
    return ist.toISOString().slice(0, 10);
  })();
  const completedToday = p.last_challenge_date === todayIst;
  void today;

  return (
    <AppShell>
      <header className="bg-gradient-to-br from-primary to-accent px-5 pt-12 pb-20 text-white">
        <p className="text-sm font-medium text-white/80">Welcome back</p>
        <h1 className="font-display text-3xl font-extrabold">{p.first_name} 👋</h1>
        <p className="mt-1 text-sm text-white/80">5 minutes. 6 questions. Let's go.</p>
      </header>

      <div className="-mt-14 space-y-4 px-5">
        <Card className="rounded-3xl p-5 shadow-lg shadow-primary/10">
          {completedToday ? (
            <CompletedCard />
          ) : (
            <StartCard pending={startMut.isPending} onStart={() => startMut.mutate()} />
          )}
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Stat icon={Trophy} label="Total Points" value={p.total_points} tint="bg-amber-50 text-amber-600" />
          <Stat icon={Flame} label="Current Streak" value={`${p.current_streak}d`} tint="bg-orange-50 text-orange-600" />
          <Stat icon={Star} label="Best Streak" value={`${p.best_streak}d`} tint="bg-violet-50 text-violet-600" />
          <Stat icon={BookOpen} label="Challenges" value={p.total_challenges_completed} tint="bg-blue-50 text-blue-600" />
          <Stat icon={Target} label="Accuracy" value={`${p.accuracy}%`} tint="bg-emerald-50 text-emerald-600" className="col-span-2" />
        </div>
      </div>
    </AppShell>
  );
}

function StartCard({ pending, onStart }: { pending: boolean; onStart: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const unlockAt = istUnlockTimeUtcMs(new Date(now));
  const locked = now < unlockAt;
  const remaining = unlockAt - now;
  const hh = Math.floor(remaining / 3_600_000);
  const mm = Math.floor((remaining % 3_600_000) / 60_000);
  const ss = Math.floor((remaining % 60_000) / 1000);

  return (
    <div className="text-center">
      <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
        <Sparkles className="h-3.5 w-3.5" />
        {locked ? "Unlocks at 7 PM IST" : "Today's challenge is ready"}
      </div>
      <h2 className="mt-3 font-display text-2xl font-bold">
        {locked ? "Get ready" : "Start today's challenge"}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {locked
          ? `Unlocks in ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`
          : "6 questions, 5 minutes, one shot."}
      </p>
      <Button
        disabled={pending}
        onClick={onStart}
        className="mt-4 h-12 w-full rounded-2xl bg-gradient-to-r from-primary to-accent text-base font-semibold shadow-lg shadow-primary/30 hover:opacity-95"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : locked ? "Start anyway" : "Start now"}
      </Button>
    </div>
  );
}

function CompletedCard() {
  return (
    <div className="text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success/15 text-success">
        <Clock className="h-7 w-7" />
      </div>
      <h2 className="mt-3 font-display text-2xl font-bold">Challenge completed!</h2>
      <p className="mt-1 text-sm text-muted-foreground">Come back tomorrow at 7 PM for a brand new challenge.</p>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tint,
  className,
}: {
  icon: typeof Trophy;
  label: string;
  value: string | number;
  tint: string;
  className?: string;
}) {
  return (
    <Card className={`rounded-2xl border-none p-4 shadow-sm ${className ?? ""}`}>
      <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${tint}`}>
        <Icon className="h-4.5 w-4.5" />
      </div>
      <p className="mt-3 text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-2xl font-bold">{value}</p>
    </Card>
  );
}