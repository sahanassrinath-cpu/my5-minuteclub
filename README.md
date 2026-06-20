# My 5-Minute Club

My 5-Minute Club is a kid-friendly daily quiz app. Children get one 5-minute session with 6 questions, a results review, streak/points tracking, and an optional bonus puzzle reward for perfect scores.

## Current App Location

The application source lives in:

```text
my5-minuteclub-main/
```

## What Is Included

- Daily 6-question challenge flow
- 5-minute original session timer
- OpenAI-backed question generation with a local fallback
- No-repeat question avoidance using prior challenge history
- Bonus puzzle unlocked only after a perfect 6/6 score
- Results screen with answer review, explanations, final score, and bonus points
- Supabase authentication and challenge storage
- Placeholder Premium Plans widgets on the home page
- Capacitor Android and iOS project scaffolding

## Local Setup

```bash
cd my5-minuteclub-main
pnpm install
pnpm dev --host 127.0.0.1 --port 8081
```

Open:

```text
http://127.0.0.1:8081/
```

## Environment Variables

Create a local `.env` file in `my5-minuteclub-main/`.

Required:

```env
SUPABASE_URL="..."
SUPABASE_PUBLISHABLE_KEY="..."
SUPABASE_SERVICE_ROLE_KEY="..."
VITE_SUPABASE_URL="..."
VITE_SUPABASE_PUBLISHABLE_KEY="..."
OPENAI_API_KEY="..."
OPENAI_MODEL="gpt-5.2"
```

Notes:

- `.env` is intentionally ignored by Git.
- Never commit OpenAI or Supabase secret keys.
- Use `OPENAI_API_KEY` only on the server side. Do not expose it as a `VITE_` variable.

## Validation

The latest local validation used:

```bash
pnpm build
./node_modules/.bin/eslint src/routes/_authenticated/home.tsx src/routes/_authenticated/results.$challengeId.tsx
```

## Assumptions

- A child can attempt only one daily challenge for the current day.
- The daily challenge unlocks around 7 PM IST, but the current UI still allows "Start anyway" for testing.
- The bonus puzzle is an exclusive reward and unlocks only when the quiz score is exactly 6/6.
- The bonus puzzle uses the original 5-minute timer. No extra time is added.
- A bonus answer submitted while the on-screen timer is still running is considered completed within time, whether the answer is right or wrong.
- OpenAI generation is preferred when `OPENAI_API_KEY` is configured. Local fallback questions keep the app usable if OpenAI is unavailable.
- Premium Plans are display-only placeholders. They do not grant access, start billing, or call any backend subscription flow.

## Trade-offs

- The repository currently keeps the imported project under `my5-minuteclub-main/` instead of flattening the source into the Git root. This preserves the downloaded project structure and avoids accidental path churn.
- The app still uses the existing Lovable/TanStack Vite configuration package for build tooling. Runtime question generation no longer uses Lovable; replacing the build scaffold should be a separate migration.
- Question uniqueness is best-effort. OpenAI receives recent prior question text to avoid repeats, and the fallback generator filters known questions, but semantic near-duplicates can still happen.
- Bonus puzzle completion uses client timer state plus saved answer data for the user-facing result. This matches what the child saw on screen, but production hardening should add a dedicated database column for exact completion-within-time auditing.
- Supabase schema types are checked into the app, but they should be regenerated after future database migrations.
- Mobile scaffolding is present, but store-ready release builds, signing, and QA are separate tasks.

## GitHub Status

This snapshot is prepared on branch:

```text
codex/prepare-5-minute-club-app
```

If the local machine is authenticated with GitHub, push with:

```bash
git push -u origin codex/prepare-5-minute-club-app
```
