import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, first_name, email, mobile_number, age, total_points, current_streak, best_streak, total_challenges_completed, total_questions_attempted, total_correct_answers, last_challenge_date, created_at",
      )
      .eq("id", userId)
      .single();
    if (error) throw error;
    const accuracy =
      data.total_questions_attempted > 0
        ? Math.round((data.total_correct_answers / data.total_questions_attempted) * 100)
        : 0;
    return { ...data, accuracy };
  });
