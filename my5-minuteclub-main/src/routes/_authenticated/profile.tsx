import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { AppShell } from "@/components/app/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, LogOut, Mail, Phone, Cake } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const q = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  async function handleSignOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (q.isLoading || !q.data) {
    return (
      <AppShell>
        <div className="flex h-[80vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }
  const p = q.data;
  const initials = p.first_name.slice(0, 2).toUpperCase();

  return (
    <AppShell>
      <header className="bg-gradient-to-br from-primary to-accent px-5 pt-12 pb-14 text-center text-white">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-white/20 font-display text-3xl font-extrabold backdrop-blur">
          {initials}
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold">{p.first_name}</h1>
        <p className="text-sm text-white/80">
          Member since {new Date(p.created_at).toLocaleDateString()}
        </p>
      </header>

      <div className="-mt-8 space-y-4 px-5">
        <Card className="rounded-3xl border-none p-5 shadow-sm">
          <h2 className="font-display text-base font-bold">Your stats</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Stat label="Total points" value={p.total_points} />
            <Stat label="Accuracy" value={`${p.accuracy}%`} />
            <Stat label="Current streak" value={`${p.current_streak} days`} />
            <Stat label="Best streak" value={`${p.best_streak} days`} />
            <Stat label="Challenges done" value={p.total_challenges_completed} />
            <Stat label="Questions tried" value={p.total_questions_attempted} />
          </dl>
        </Card>

        <Card className="rounded-3xl border-none p-5 shadow-sm">
          <h2 className="font-display text-base font-bold">Account</h2>
          <ul className="mt-3 space-y-3 text-sm">
            <Row icon={Mail} value={p.email} />
            <Row icon={Phone} value={p.mobile_number} />
            <Row icon={Cake} value={`Age ${p.age}`} />
          </ul>
        </Card>

        <Button
          variant="outline"
          onClick={handleSignOut}
          className="h-12 w-full rounded-2xl text-base font-semibold"
        >
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-muted/50 p-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-display text-lg font-bold">{value}</dd>
    </div>
  );
}

function Row({ icon: Icon, value }: { icon: typeof Mail; value: string }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <span className="font-medium">{value}</span>
    </li>
  );
}
