import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { getOrStartTodayChallenge } from "@/lib/challenge.functions";
import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Trophy,
  Flame,
  Star,
  BookOpen,
  Target,
  Loader2,
  Sparkles,
  Clock,
  Lock,
  Rocket,
  Medal,
  Crown,
} from "lucide-react";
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
          <Stat
            icon={Trophy}
            label="Total Points"
            value={p.total_points}
            tint="bg-amber-50 text-amber-600"
          />
          <Stat
            icon={Flame}
            label="Current Streak"
            value={`${p.current_streak}d`}
            tint="bg-orange-50 text-orange-600"
          />
          <Stat
            icon={Star}
            label="Best Streak"
            value={`${p.best_streak}d`}
            tint="bg-violet-50 text-violet-600"
          />
          <Stat
            icon={BookOpen}
            label="Challenges"
            value={p.total_challenges_completed}
            tint="bg-blue-50 text-blue-600"
          />
          <Stat
            icon={Target}
            label="Accuracy"
            value={`${p.accuracy}%`}
            tint="bg-emerald-50 text-emerald-600"
            className="col-span-2"
          />
        </div>

        <PremiumPlans />
      </div>
    </AppShell>
  );
}

const premiumPlans = [
  {
    title: "GO",
    subtitle: "More Questions, More Fun",
    icon: Rocket,
    badge: null,
    accent: "from-sky-500 to-emerald-400",
    iconTint: "bg-sky-50 text-sky-600",
    ringTint: "ring-sky-100",
    features: [
      "Access to a larger question bank",
      "Choose question types (Math, Science, English, GK, Logic)",
      "Personalized daily challenges",
    ],
  },
  {
    title: "PRO",
    subtitle: "Olympiad Excellence",
    icon: Medal,
    badge: "Most Popular",
    accent: "from-primary to-accent",
    iconTint: "bg-violet-50 text-primary",
    ringTint: "ring-violet-100",
    features: [
      "Age-based Olympiad preparation",
      "Math, Science, English, and Reasoning Olympiad questions",
      "AI-powered adaptive difficulty",
      "Weekly mock quizzes",
    ],
  },
  {
    title: "ELITE",
    subtitle: "Everything Included",
    icon: Crown,
    badge: "Best Value",
    accent: "from-amber-500 to-rose-500",
    iconTint: "bg-amber-50 text-amber-600",
    ringTint: "ring-amber-100",
    features: [
      "Includes GO and PRO features",
      "Unlimited question bank",
      "Olympiad preparation",
      "Advanced analytics and progress tracking",
      "Parent insights dashboard",
      "Early access to new features",
    ],
  },
] as const;

function PremiumPlans() {
  const [showPlans, setShowPlans] = useState(false);

  return (
    <section className="space-y-3 pb-4">
      <Card className="rounded-3xl border-none p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-primary">Premium Plans</p>
            <h2 className="font-display text-xl font-extrabold">Level up the daily challenge</h2>
            <p className="mt-1 text-sm font-medium text-muted-foreground">
              GO, PRO, and ELITE plans are coming soon.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={showPlans ? "secondary" : "default"}
          onClick={() => setShowPlans((open) => !open)}
          className="mt-4 h-11 w-full rounded-2xl text-sm font-bold"
        >
          {showPlans ? "Hide Plans" : "Show More Plans"}
        </Button>
      </Card>

      {showPlans && (
        <div className="space-y-3">
          {premiumPlans.map((plan) => (
            <PremiumPlanCard key={plan.title} plan={plan} />
          ))}
        </div>
      )}
    </section>
  );
}

function PremiumPlanCard({ plan }: { plan: (typeof premiumPlans)[number] }) {
  const Icon = plan.icon;
  return (
    <Card
      className={`overflow-hidden rounded-3xl border-none p-0 shadow-sm ring-1 ${plan.ringTint}`}
    >
      <div className={`h-1.5 bg-gradient-to-r ${plan.accent}`} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${plan.iconTint}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-extrabold leading-none">{plan.title}</h3>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">{plan.subtitle}</p>
            </div>
          </div>
          {plan.badge && (
            <span
              className={`shrink-0 rounded-full bg-gradient-to-r ${plan.accent} px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sm`}
            >
              {plan.badge}
            </span>
          )}
        </div>

        <ul className="mt-4 space-y-2.5">
          {plan.features.map((feature) => (
            <li key={feature} className="flex gap-2.5 text-sm leading-snug text-foreground/80">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Lock className="h-3 w-3" />
              </span>
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <Button
          disabled
          className="mt-4 h-11 w-full rounded-2xl bg-muted text-sm font-bold text-muted-foreground opacity-100"
        >
          Coming Soon
        </Button>
      </div>
    </Card>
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
        {pending ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : locked ? (
          "Start anyway"
        ) : (
          "Start now"
        )}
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
      <p className="mt-1 text-sm text-muted-foreground">
        Come back tomorrow at 7 PM for a brand new challenge.
      </p>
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
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-3 text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-display text-2xl font-bold">{value}</p>
    </Card>
  );
}
