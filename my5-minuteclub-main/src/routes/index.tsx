import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "My 5-Minute Club — 5 minutes. 6 questions. Every day at 7 PM." },
      {
        name: "description",
        content:
          "Daily quiz challenge for ages 5–20. Build streaks, earn points, learn something new every day.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      navigate({ to: data.session ? "/home" : "/auth", replace: true });
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, [navigate]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary to-accent text-white">
      <div className="text-center">
        <h1 className="font-display text-4xl font-extrabold">My 5-Minute Club</h1>
        <p className="mt-2 text-white/80">5 minutes. 6 questions. Every day at 7 PM.</p>
        <Loader2 className="mx-auto mt-6 h-6 w-6 animate-spin" aria-hidden />
        <span className="sr-only">{checking ? "Loading" : "Redirecting"}</span>
      </div>
    </div>
  );
}
