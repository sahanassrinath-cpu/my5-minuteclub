import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { istToday, istYesterday } from "./ist";

type StoredQuestion = {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

function difficultyLabel(age: number) {
  if (age <= 8) return "very easy, simple vocabulary, cheerful";
  if (age <= 12) return "medium, elementary school level";
  if (age <= 16) return "intermediate, middle/high school level";
  return "advanced, late high school / early college level";
}

const AiSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(3),
        options: z.array(z.string().min(1)).length(4),
        correctAnswer: z.string().min(1),
        explanation: z.string().min(3),
      }),
    )
    .length(6),
});

async function generateQuestions(age: number): Promise<StoredQuestion[]> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("AI service is not configured.");
  const { generateText } = await import("ai");
  const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
  const gateway = createLovableAiGatewayProvider(apiKey);

  const categories = ["logic", "general knowledge", "science", "vocabulary", "fun facts", "reasoning"];
  const prompt = `Generate exactly 6 multiple-choice quiz questions for a user aged ${age}.
Difficulty: ${difficultyLabel(age)}.
Mix categories across these: ${categories.join(", ")}. Use a different category for each of the 6 questions when possible.
Requirements: age appropriate, educational, positive, family-friendly, safe. Four answer choices per question. Exactly one correct answer. Include a short explanation suitable for the age.

Return ONLY raw JSON (no markdown, no commentary) in this exact shape:
{"questions":[{"question":"","options":["","","",""],"correctAnswer":"","explanation":""}]}
The "correctAnswer" string MUST exactly match one of the four option strings.`;

  const { text } = await generateText({
    model: gateway("google/gemini-3-flash-preview"),
    prompt,
    temperature: 0.8,
  });

  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Could not parse AI response.");
    parsed = JSON.parse(match[0]);
  }
  const result = AiSchema.parse(parsed);
  for (const q of result.questions) {
    if (!q.options.includes(q.correctAnswer)) {
      throw new Error("AI returned a correctAnswer that is not in options.");
    }
  }
  return result.questions;
}

/** Client-safe view of a question (no answer / explanation). */
export type ClientQuestion = { index: number; question: string; options: string[] };

export type TodayChallengeResponse =
  | {
      status: "completed";
      challengeId: string;
      completedAt: string;
      score: number;
    }
  | {
      status: "ready";
      challengeId: string;
      startedAt: string;
      questions: ClientQuestion[];
    };

/** Returns / generates today's challenge. Idempotent per IST day. */
export const getOrStartTodayChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TodayChallengeResponse> => {
    const { supabase, userId } = context;
    const today = istToday();

    const { data: existing, error: exErr } = await supabase
      .from("challenges")
      .select("id, questions, started_at, completed_at, score")
      .eq("user_id", userId)
      .eq("challenge_date", today)
      .maybeSingle();
    if (exErr) throw exErr;

    if (existing) {
      if (existing.completed_at) {
        return {
          status: "completed",
          challengeId: existing.id,
          completedAt: existing.completed_at,
          score: existing.score ?? 0,
        };
      }
      const qs = existing.questions as StoredQuestion[];
      return {
        status: "ready",
        challengeId: existing.id,
        startedAt: existing.started_at,
        questions: qs.map((q, i) => ({ index: i, question: q.question, options: q.options })),
      };
    }

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("age")
      .eq("id", userId)
      .single();
    if (pErr) throw pErr;

    const questions = await generateQuestions(profile.age);
    const { data: inserted, error: insErr } = await supabase
      .from("challenges")
      .insert({
        user_id: userId,
        challenge_date: today,
        questions,
      })
      .select("id, started_at")
      .single();
    if (insErr) throw insErr;

    return {
      status: "ready",
      challengeId: inserted.id,
      startedAt: inserted.started_at,
      questions: questions.map((q, i) => ({ index: i, question: q.question, options: q.options })),
    };
  });

const SubmitSchema = z.object({
  challengeId: z.string().uuid(),
  answers: z.array(z.string().nullable()).length(6),
  timeTakenSeconds: z.number().int().min(0).max(360),
});

export type SubmitResultQuestion = {
  index: number;
  question: string;
  options: string[];
  selectedAnswer: string | null;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
};

export type SubmitChallengeResponse = {
  challengeId: string;
  score: number;
  correct: number;
  incorrect: number;
  skipped: number;
  timeTakenSeconds: number;
  questions: SubmitResultQuestion[];
  totalPoints: number;
  currentStreak: number;
  bestStreak: number;
};

export const submitChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SubmitSchema.parse(input))
  .handler(async ({ data, context }): Promise<SubmitChallengeResponse> => {
    const { supabase, userId } = context;

    const { data: challenge, error: cErr } = await supabase
      .from("challenges")
      .select("id, user_id, questions, started_at, completed_at, challenge_date")
      .eq("id", data.challengeId)
      .single();
    if (cErr) throw cErr;
    if (challenge.user_id !== userId) throw new Error("Forbidden");
    if (challenge.completed_at) throw new Error("Challenge already submitted.");

    const questions = challenge.questions as StoredQuestion[];
    let correct = 0;
    let attempted = 0;
    const rows = questions.map((q, i) => {
      const selected = data.answers[i] ?? null;
      const isCorrect = selected !== null && selected === q.correctAnswer;
      if (selected !== null) attempted += 1;
      if (isCorrect) correct += 1;
      return {
        challenge_id: challenge.id,
        question_index: i,
        question: q.question,
        options: q.options,
        selected_answer: selected,
        correct_answer: q.correctAnswer,
        is_correct: isCorrect,
        explanation: q.explanation,
      };
    });

    const { error: histErr } = await supabase.from("question_history").insert(rows);
    if (histErr) throw histErr;

    const completedAt = new Date().toISOString();
    const { error: updErr } = await supabase
      .from("challenges")
      .update({
        score: correct,
        correct_answers: correct,
        questions_attempted: attempted,
        points_earned: correct,
        time_taken_seconds: data.timeTakenSeconds,
        completed_at: completedAt,
      })
      .eq("id", challenge.id);
    if (updErr) throw updErr;

    // Update profile aggregates + streak
    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select(
        "total_points, total_challenges_completed, total_questions_attempted, total_correct_answers, current_streak, best_streak, last_challenge_date",
      )
      .eq("id", userId)
      .single();
    if (pErr) throw pErr;

    const today = challenge.challenge_date as string;
    const yesterday = istYesterday(today);
    let nextStreak = 1;
    if (profile.last_challenge_date === yesterday) nextStreak = profile.current_streak + 1;
    else if (profile.last_challenge_date === today) nextStreak = profile.current_streak;
    const nextBest = Math.max(profile.best_streak, nextStreak);

    const { error: upErr } = await supabase
      .from("profiles")
      .update({
        total_points: profile.total_points + correct,
        total_challenges_completed: profile.total_challenges_completed + 1,
        total_questions_attempted: profile.total_questions_attempted + 6,
        total_correct_answers: profile.total_correct_answers + correct,
        current_streak: nextStreak,
        best_streak: nextBest,
        last_challenge_date: today,
      })
      .eq("id", userId);
    if (upErr) throw upErr;

    return {
      challengeId: challenge.id,
      score: correct,
      correct,
      incorrect: attempted - correct,
      skipped: 6 - attempted,
      timeTakenSeconds: data.timeTakenSeconds,
      questions: questions.map((q, i) => ({
        index: i,
        question: q.question,
        options: q.options,
        selectedAnswer: data.answers[i] ?? null,
        correctAnswer: q.correctAnswer,
        isCorrect: data.answers[i] === q.correctAnswer,
        explanation: q.explanation,
      })),
      totalPoints: profile.total_points + correct,
      currentStreak: nextStreak,
      bestStreak: nextBest,
    };
  });

const ResultsInput = z.object({ challengeId: z.string().uuid() });

export const getChallengeResults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ResultsInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: challenge, error } = await supabase
      .from("challenges")
      .select("id, user_id, score, time_taken_seconds, completed_at, questions_attempted, correct_answers")
      .eq("id", data.challengeId)
      .single();
    if (error) throw error;
    if (challenge.user_id !== userId) throw new Error("Forbidden");

    const { data: history, error: hErr } = await supabase
      .from("question_history")
      .select("question_index, question, options, selected_answer, correct_answer, is_correct, explanation")
      .eq("challenge_id", challenge.id)
      .order("question_index");
    if (hErr) throw hErr;

    return {
      challengeId: challenge.id,
      score: challenge.score ?? 0,
      timeTakenSeconds: challenge.time_taken_seconds ?? 0,
      correct: challenge.correct_answers,
      incorrect: (challenge.questions_attempted ?? 0) - challenge.correct_answers,
      skipped: 6 - (challenge.questions_attempted ?? 0),
      completedAt: challenge.completed_at,
      questions: history.map((h) => ({
        index: h.question_index,
        question: h.question,
        options: h.options as string[],
        selectedAnswer: h.selected_answer,
        correctAnswer: h.correct_answer,
        isCorrect: h.is_correct,
        explanation: h.explanation,
      })),
    };
  });