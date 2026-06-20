import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { istToday } from "./ist";

export const getCommunityStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = istToday();

    const { data: todays } = await supabaseAdmin
      .from("challenges")
      .select("user_id, score, completed_at")
      .eq("challenge_date", today);

    const rows = todays ?? [];
    const completed = rows.filter((r) => r.completed_at !== null);
    const membersActive = new Set(rows.map((r) => r.user_id)).size;
    const avgScore =
      completed.length > 0
        ? Math.round(
            (completed.reduce((s, r) => s + (r.score ?? 0), 0) / completed.length) * 10,
          ) / 10
        : 0;

    const { data: bestRow } = await supabaseAdmin
      .from("profiles")
      .select("best_streak")
      .order("best_streak", { ascending: false })
      .limit(1)
      .maybeSingle();

    return {
      membersActiveToday: membersActive,
      challengesCompletedToday: completed.length,
      averageScoreToday: avgScore,
      highestStreak: bestRow?.best_streak ?? 0,
    };
  });