import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getCommunityStats } from "@/lib/community.functions";
import { AppShell } from "@/components/app/AppShell";
import { Card } from "@/components/ui/card";
import { Loader2, Users, CheckCircle2, BarChart3, Flame } from "lucide-react";

export const Route = createFileRoute("/_authenticated/community")({
  component: CommunityPage,
});

function CommunityPage() {
  const fetchStats = useServerFn(getCommunityStats);
  const q = useQuery({
    queryKey: ["community-stats"],
    queryFn: () => fetchStats(),
    staleTime: 60_000,
  });

  return (
    <AppShell>
      <header className="bg-gradient-to-br from-primary to-accent px-5 pt-12 pb-14 text-white">
        <h1 className="font-display text-3xl font-extrabold">Community</h1>
        <p className="mt-1 text-sm text-white/80">
          You're not alone. Here's how the club is doing today.
        </p>
      </header>

      <div className="-mt-8 space-y-3 px-5">
        {q.isLoading || !q.data ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <Stat
              icon={Users}
              label="Members active today"
              value={q.data.membersActiveToday}
              tint="bg-violet-50 text-violet-600"
            />
            <Stat
              icon={CheckCircle2}
              label="Challenges completed today"
              value={q.data.challengesCompletedToday}
              tint="bg-emerald-50 text-emerald-600"
            />
            <Stat
              icon={BarChart3}
              label="Average score today"
              value={`${q.data.averageScoreToday}/6`}
              tint="bg-blue-50 text-blue-600"
            />
            <Stat
              icon={Flame}
              label="Highest streak"
              value={`${q.data.highestStreak} days`}
              tint="bg-orange-50 text-orange-600"
            />
          </>
        )}
      </div>
    </AppShell>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  tint,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  tint: string;
}) {
  return (
    <Card className="flex items-center gap-4 rounded-2xl border-none p-4 shadow-sm">
      <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${tint}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="font-display text-2xl font-bold">{value}</p>
      </div>
    </Card>
  );
}
