ALTER TABLE public.challenges
ADD COLUMN IF NOT EXISTS bonus_challenge jsonb,
ADD COLUMN IF NOT EXISTS bonus_selected_answer text,
ADD COLUMN IF NOT EXISTS bonus_correct boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS bonus_points_possible integer NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS bonus_points_earned integer NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS bonus_completed_at timestamptz;
