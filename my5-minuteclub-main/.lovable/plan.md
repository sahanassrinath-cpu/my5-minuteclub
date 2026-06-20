# My 5-Minute Club — MVP Plan

A mobile-first PWA where users aged 5–20 complete one 6-question, 5-minute AI-generated quiz per day. Uses Lovable Cloud (auth + DB) and Lovable AI Gateway (Gemini) for question generation. Days are bounded by IST (UTC+5:30).

## Stack

- TanStack Start (existing scaffold) + Tailwind v4
- Lovable Cloud (Supabase) for auth, profiles, challenges, history
- Lovable AI Gateway (`google/gemini-3-flash-preview`) via server function for question generation
- PWA manifest + icons (installable, home-screen). No offline service worker, no push (in-app reminders only).

## Design direction

Duolingo-meets-Kahoot, premium and playful. Mobile-first card layout, rounded-2xl, soft shadows. Palette:

- Deep Blue `#1E3A8A` (primary)
- Purple `#7C3AED` (accent / gradients)
- Green `#10B981` (success)
- Coral `#F43F5E` (incorrect)
- Background `#F8FAFC`, surface white
  Typography: Outfit (display) + Inter (body) via `@fontsource`. Large tap targets, animated progress bar, score reveal animation.

## Routes

```
/                         Landing → redirects to /home if signed in, else /auth
/auth                     Login + Register tabs
/_authenticated/home      Dashboard (stats + Start Today's Challenge)
/_authenticated/quiz      Live challenge (timer + 6 questions)
/_authenticated/results/$challengeId   Score + explanations
/_authenticated/profile   Full stats + sign out
/_authenticated/community Anonymous community dashboard
/api/public/...           (none required for MVP)
```

Protected gate via integration-managed `_authenticated/route.tsx`.

## Data model (Lovable Cloud migrations)

```sql
-- profiles
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  first_name text not null,
  email text not null unique,
  mobile_number text not null unique,
  age int not null check (age between 5 and 20),
  total_points int not null default 0,
  current_streak int not null default 0,
  best_streak int not null default 0,
  total_challenges_completed int not null default 0,
  total_questions_attempted int not null default 0,
  total_correct_answers int not null default 0,
  last_challenge_date date,           -- IST date of last completed challenge
  created_at timestamptz not null default now()
);

-- challenges (one per user per IST date)
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  challenge_date date not null,        -- IST date
  questions jsonb not null,            -- generated set (server-trusted)
  score int,
  questions_attempted int default 0,
  correct_answers int default 0,
  points_earned int default 0,
  time_taken_seconds int,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, challenge_date)
);

-- per-question record
create table public.question_history (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges on delete cascade,
  question_index int not null,
  question text not null,
  options jsonb not null,
  selected_answer text,
  correct_answer text not null,
  is_correct boolean not null default false,
  explanation text not null
);
```

RLS: users can read/write their own rows. Community dashboard reads via a server function using `supabaseAdmin` returning only aggregate counts (no PII). Grants per public-schema rules. Trigger `handle_new_user` inserts a `profiles` row from `auth.users` metadata (first_name, mobile_number, age) on signup.

Accuracy % is computed in the UI from `total_correct_answers / total_questions_attempted`.

## Server functions (`src/lib/*.functions.ts`)

- `getTodayChallenge` — returns today's challenge for the user (IST date); creates a stub row if missing and not yet generated.
- `generateChallenge` — calls Lovable AI with the age-tuned prompt, validates JSON (Zod, exactly 6 items, 4 options each, `correctAnswer` ∈ options), persists `questions`, sets `started_at`. Idempotent per IST day.
- `submitChallenge({ answers, timeTakenSeconds })` — server-authoritative scoring: compares against stored `correct_answer`, writes `question_history`, updates `challenges` + `profiles` (points, streak via `last_challenge_date` IST diff, totals). Returns full results payload with explanations.
- `getProfile` — current profile + derived accuracy.
- `getCommunityStats` — today's IST anonymous aggregates: members active, challenges completed, average score, highest streak.

All except community use `requireSupabaseAuth`. Answers and explanations are never sent to client until `submitChallenge` returns (questions delivered to client expose only `question` + `options`).

## Quiz UX

- 5:00 countdown starts on first render of `/quiz`; persisted via `started_at` in DB so refresh doesn't reset (remaining = 300 − elapsed).
- One question at a time, progress dots 1/6…6/6, animated transitions.
- On answer tap, advance immediately (no reveal).
- On timeout OR last answer, call `submitChallenge`, navigate to `/results/$id`.
- Server enforces: rejects submission if `time_taken_seconds > 300 + grace`, treats missing answers as incorrect.

## Difficulty (internal only)

Map age → tier in the AI prompt: 5–8 easy, 9–12 medium, 13–16 intermediate, 17–20 advanced. Never shown to users. Categories rotated/randomized server-side across logic, GK, science, vocabulary, fun facts, reasoning.

## Daily reset & streak (IST)

Helper `istToday()` returns `YYYY-MM-DD` in Asia/Kolkata. Streak logic on submit:

- If `last_challenge_date` = yesterday (IST) → `current_streak += 1`
- Else if = today → unchanged (shouldn't occur due to unique constraint)
- Else → `current_streak = 1`
- `best_streak = max(best_streak, current_streak)`

Home screen shows "Challenge completed. Come back tomorrow at 7 PM." when today's challenge has `completed_at`. Before 7 PM IST, show "Challenge unlocks at 7 PM IST" with countdown; after 7 PM show "Today's challenge is available" with Start button. Challenge generation triggered on first Start tap.

## PWA

- `public/manifest.webmanifest` with name, short_name, theme `#1E3A8A`, `display: standalone`, icons (generated 192/512 + maskable).
- `<link rel="manifest">`, theme-color, apple-touch-icon in `__root.tsx` head.
- No service worker (per PWA skill: manifest-only for installability).
- In-app "ready" banner; browser Notification API permission prompt on home with a local 7 PM reminder while the app/tab is open (best-effort, no background push).

## Validation & security

- Zod schemas on register (age 5–20, email format, mobile required), login, and on server for AI JSON.
- RLS on all user tables; community endpoint returns aggregates only.
- No answer keys leak to client pre-submit.
- Lovable AI errors (402/429) surfaced with friendly retry UI.

## Build order

1. Enable Lovable Cloud + provision `LOVABLE_API_KEY`.
2. Migrations: profiles, challenges, question_history, RLS, grants, `handle_new_user` trigger.
3. Install fonts (`@fontsource/outfit`, `@fontsource/inter`), set Tailwind theme tokens in `src/styles.css`.
4. Auth pages (`/auth`) with register (first_name, email, mobile, age, password) and login; store metadata for trigger.
5. App shell + bottom nav (Home, Community, Profile); protected layout.
6. Server functions: profile, today's challenge, generate, submit, community stats.
7. Home dashboard with stats cards and dynamic CTA.
8. Quiz screen with persistent timer + progress.
9. Results screen with per-question explanations.
10. Community page.
11. PWA manifest + icons + meta tags; in-app 7 PM reminder.
12. Polish: empty/error states, loading skeletons, animations.

## Out of scope (MVP)

Push notifications, offline mode, native packaging, social login, leaderboards with names, admin panel.
