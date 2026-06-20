import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { istToday, istYesterday } from "./ist";

const TOTAL_CHALLENGE_SECONDS = 300;

type StoredQuestion = {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

type StoredBonusChallenge = {
  type:
    | "Logic Puzzle"
    | "Word Scramble"
    | "Pattern Puzzle"
    | "Mini Riddle"
    | "Odd One Out"
    | "Memory Puzzle";
  title: string;
  prompt: string;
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

const fallbackQuestionSets: Array<{ maxAge: number; questions: StoredQuestion[] }> = [
  {
    maxAge: 8,
    questions: [
      {
        question: "Which shape has three sides?",
        options: ["Circle", "Triangle", "Square", "Rectangle"],
        correctAnswer: "Triangle",
        explanation: "A triangle has exactly three sides.",
      },
      {
        question: "What do plants need from the sky to grow?",
        options: ["Moonlight", "Sunlight", "Smoke", "Dust"],
        correctAnswer: "Sunlight",
        explanation: "Plants use sunlight to make food and grow.",
      },
      {
        question: "Which number comes after 19?",
        options: ["18", "20", "21", "29"],
        correctAnswer: "20",
        explanation: "Counting forward from 19 gives 20.",
      },
      {
        question: "Which animal is known for saying 'meow'?",
        options: ["Dog", "Cat", "Cow", "Duck"],
        correctAnswer: "Cat",
        explanation: "Cats are the animals that usually make a meow sound.",
      },
      {
        question: "Which word means the opposite of hot?",
        options: ["Warm", "Cold", "Bright", "Fast"],
        correctAnswer: "Cold",
        explanation: "Cold is the opposite of hot.",
      },
      {
        question: "If you have 2 apples and get 2 more, how many apples do you have?",
        options: ["2", "3", "4", "5"],
        correctAnswer: "4",
        explanation: "2 plus 2 equals 4.",
      },
    ],
  },
  {
    maxAge: 12,
    questions: [
      {
        question: "Which planet is closest to the Sun?",
        options: ["Venus", "Earth", "Mercury", "Mars"],
        correctAnswer: "Mercury",
        explanation: "Mercury is the first planet from the Sun.",
      },
      {
        question: "What is 12 x 6?",
        options: ["62", "68", "72", "76"],
        correctAnswer: "72",
        explanation: "12 multiplied by 6 equals 72.",
      },
      {
        question: "Which part of speech describes an action?",
        options: ["Noun", "Verb", "Adjective", "Preposition"],
        correctAnswer: "Verb",
        explanation: "A verb is a word that shows an action or state.",
      },
      {
        question: "Which gas do humans breathe in to survive?",
        options: ["Oxygen", "Carbon dioxide", "Helium", "Nitrogen only"],
        correctAnswer: "Oxygen",
        explanation: "Humans need oxygen for their bodies to work.",
      },
      {
        question: "A rectangle has a length of 8 and width of 3. What is its area?",
        options: ["11", "22", "24", "64"],
        correctAnswer: "24",
        explanation: "Area is length times width, so 8 x 3 = 24.",
      },
      {
        question: "Which ocean is the largest on Earth?",
        options: ["Atlantic", "Indian", "Arctic", "Pacific"],
        correctAnswer: "Pacific",
        explanation: "The Pacific Ocean is the largest ocean.",
      },
    ],
  },
  {
    maxAge: 16,
    questions: [
      {
        question: "What is the square root of 144?",
        options: ["10", "11", "12", "14"],
        correctAnswer: "12",
        explanation: "12 x 12 equals 144.",
      },
      {
        question: "Which organ pumps blood through the body?",
        options: ["Brain", "Heart", "Lung", "Stomach"],
        correctAnswer: "Heart",
        explanation: "The heart pumps blood through the circulatory system.",
      },
      {
        question: "What does a metaphor do?",
        options: [
          "Compares using like or as",
          "Gives human traits to objects",
          "Directly compares two unlike things",
          "Repeats beginning sounds",
        ],
        correctAnswer: "Directly compares two unlike things",
        explanation: "A metaphor says one thing is another to create a strong comparison.",
      },
      {
        question: "Which process turns liquid water into water vapor?",
        options: ["Condensation", "Evaporation", "Freezing", "Melting"],
        correctAnswer: "Evaporation",
        explanation: "Evaporation happens when liquid water becomes vapor.",
      },
      {
        question: "If 3x + 4 = 19, what is x?",
        options: ["3", "4", "5", "6"],
        correctAnswer: "5",
        explanation: "Subtract 4 to get 15, then divide by 3 to get 5.",
      },
      {
        question: "Which civilization built the pyramids at Giza?",
        options: ["Ancient Egyptians", "Romans", "Mayans", "Vikings"],
        correctAnswer: "Ancient Egyptians",
        explanation: "The pyramids at Giza were built by the ancient Egyptians.",
      },
    ],
  },
  {
    maxAge: Number.POSITIVE_INFINITY,
    questions: [
      {
        question: "Which value is equivalent to 2 to the power of 5?",
        options: ["10", "16", "25", "32"],
        correctAnswer: "32",
        explanation: "2 to the power of 5 means 2 x 2 x 2 x 2 x 2, which equals 32.",
      },
      {
        question: "What is the main role of mitochondria in a cell?",
        options: [
          "Store genetic information",
          "Produce usable energy",
          "Control protein shape",
          "Digest only fats",
        ],
        correctAnswer: "Produce usable energy",
        explanation: "Mitochondria help convert food energy into ATP, a usable energy form.",
      },
      {
        question: "Which sentence uses a semicolon correctly?",
        options: [
          "I studied hard; I passed the quiz.",
          "I studied; hard I passed the quiz.",
          "I; studied hard and passed.",
          "I studied hard I; passed the quiz.",
        ],
        correctAnswer: "I studied hard; I passed the quiz.",
        explanation: "A semicolon can join two closely related independent clauses.",
      },
      {
        question: "In probability, what is the chance of flipping heads on a fair coin?",
        options: ["10%", "25%", "50%", "75%"],
        correctAnswer: "50%",
        explanation: "A fair coin has two equally likely outcomes, so heads has probability 1/2.",
      },
      {
        question: "Which event started World War I?",
        options: [
          "The fall of Rome",
          "The assassination of Archduke Franz Ferdinand",
          "The signing of Magna Carta",
          "The moon landing",
        ],
        correctAnswer: "The assassination of Archduke Franz Ferdinand",
        explanation: "That assassination in 1914 triggered the crisis that led to World War I.",
      },
      {
        question: "What does a catalyst do in a chemical reaction?",
        options: [
          "Slows every reaction",
          "Changes reaction speed without being used up",
          "Turns solids into gases only",
          "Removes all products",
        ],
        correctAnswer: "Changes reaction speed without being used up",
        explanation: "A catalyst changes the reaction rate and is not consumed overall.",
      },
    ],
  },
];

function normalizeQuestionText(question: string) {
  return question.toLowerCase().replace(/\s+/g, " ").trim();
}

function seededNumber(seed: string) {
  let value = 0;
  for (let i = 0; i < seed.length; i += 1) {
    value = (value * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return value || 1;
}

function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  const next = [...items];
  let state = seededNumber(seed);
  for (let i = next.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function fallbackQuestionPool(age: number, seed: string): StoredQuestion[] {
  const base =
    fallbackQuestionSets.find((set) => age <= set.maxAge)?.questions ??
    fallbackQuestionSets[0].questions;
  const n = seededNumber(`${seed}:${age}`);
  const easy = age <= 8;
  const middle = age <= 12;
  const a = easy ? 2 + (n % 8) : middle ? 6 + (n % 14) : 10 + (n % 20);
  const b = easy ? 1 + ((n >> 3) % 7) : middle ? 4 + ((n >> 3) % 12) : 7 + ((n >> 3) % 18);
  const wordSets = easy
    ? [
        ["DOG", "God", "Dog", "Dig", "Dot"],
        ["SUN", "Run", "Son", "Sun", "Fun"],
        ["BOOK", "Book", "Cook", "Look", "Boot"],
      ]
    : middle
      ? [
          ["PLANET", "Planet", "Planted", "Panel", "Plane"],
          ["BRIDGE", "Bridge", "Badge", "Bright", "Budget"],
          ["FOREST", "Forest", "Foster", "Frost", "Fort"],
        ]
      : [
          ["ENERGY", "Energy", "Engine", "Enjoy", "Entry"],
          ["LOGIC", "Logic", "Login", "Local", "Lotus"],
          ["ORBIT", "Orbit", "Robot", "Ratio", "Tribe"],
        ];
  const word = wordSets[n % wordSets.length];

  return [
    ...base,
    {
      question: `What is ${a} + ${b}?`,
      options: [`${a + b - 1}`, `${a + b}`, `${a + b + 1}`, `${a + b + 2}`],
      correctAnswer: `${a + b}`,
      explanation: `${a} plus ${b} equals ${a + b}.`,
    },
    {
      question: `What is ${Math.max(a, b)} - ${Math.min(a, b)}?`,
      options: [
        `${Math.max(a, b) - Math.min(a, b)}`,
        `${Math.max(a, b) - Math.min(a, b) + 1}`,
        `${Math.max(a, b) + Math.min(a, b)}`,
        `${Math.min(a, b)}`,
      ],
      correctAnswer: `${Math.max(a, b) - Math.min(a, b)}`,
      explanation: `Subtracting ${Math.min(a, b)} from ${Math.max(a, b)} gives ${Math.max(a, b) - Math.min(a, b)}.`,
    },
    {
      question: `Which word is made by unscrambling ${word[0]}?`,
      options: [word[1], word[2], word[3], word[4]],
      correctAnswer: word[1],
      explanation: `${word[0]} can be rearranged to spell ${word[1]}.`,
    },
    {
      question: `What comes next in this pattern: ${a}, ${a + 2}, ${a + 4}, ?`,
      options: [`${a + 5}`, `${a + 6}`, `${a + 7}`, `${a + 8}`],
      correctAnswer: `${a + 6}`,
      explanation: "The pattern adds 2 each time.",
    },
    {
      question: `If you double ${b}, what do you get?`,
      options: [`${b + 2}`, `${b * 2}`, `${b * 3}`, `${b * 2 + 1}`],
      correctAnswer: `${b * 2}`,
      explanation: `Double means two times the number, so ${b} x 2 = ${b * 2}.`,
    },
    {
      question: easy
        ? "Which item would melt in the sun?"
        : "Which material is usually attracted to a magnet?",
      options: easy ? ["Ice", "Rock", "Pencil", "Book"] : ["Wood", "Plastic", "Iron", "Paper"],
      correctAnswer: easy ? "Ice" : "Iron",
      explanation: easy
        ? "Ice melts when it gets warm."
        : "Iron is a magnetic metal, so magnets can attract it.",
    },
    {
      question: middle
        ? "Which sentence is written in past tense?"
        : "Which choice is a complete sentence?",
      options: middle
        ? ["I walk home.", "I walked home.", "I will walk home.", "I am walking home."]
        : ["Because the rain.", "The bird flew away.", "Under the table.", "Running fast."],
      correctAnswer: middle ? "I walked home." : "The bird flew away.",
      explanation: middle
        ? "Walked shows the action happened in the past."
        : "A complete sentence has a subject and a full idea.",
    },
  ];
}

function fallbackQuestions(
  age: number,
  excludedQuestions: Set<string>,
  seed: string,
): StoredQuestion[] {
  const unique = new Map<string, StoredQuestion>();
  for (const question of fallbackQuestionPool(age, seed)) {
    const key = normalizeQuestionText(question.question);
    if (!excludedQuestions.has(key)) unique.set(key, question);
  }
  const available = shuffleWithSeed([...unique.values()], seed);
  if (available.length >= 6) return available.slice(0, 6);

  const topUp = shuffleWithSeed(
    fallbackQuestionPool(age, `${seed}:top-up`),
    `${seed}:top-up`,
  ).filter((question) => !available.some((existing) => existing.question === question.question));
  return [...available, ...topUp].slice(0, 6);
}

type OpenAIContentPart = {
  text?: string;
};

type OpenAIOutputItem = {
  content?: OpenAIContentPart[];
};

type OpenAIResponse = {
  output_text?: string;
  output?: OpenAIOutputItem[];
};

function extractOpenAIOutputText(response: unknown) {
  const data = response as OpenAIResponse;
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  const parts =
    data.output
      ?.flatMap((item) => item.content ?? [])
      .map((part) => part.text)
      .filter((text): text is string => typeof text === "string" && text.trim().length > 0) ?? [];

  const text = parts.join("\n").trim();
  if (!text) throw new Error("OpenAI response did not include text output.");
  return text;
}

async function generateQuestionsWithOpenAI(prompt: string, apiKey: string) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? "gpt-5.2",
      input: prompt,
      max_output_tokens: 2500,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `OpenAI question generation failed (${response.status}): ${detail.slice(0, 300)}`,
    );
  }

  return extractOpenAIOutputText(await response.json());
}

const bonusChallengeSets: Array<{ maxAge: number; challenges: StoredBonusChallenge[] }> = [
  {
    maxAge: 8,
    challenges: [
      {
        type: "Pattern Puzzle",
        title: "Number Ladder",
        prompt: "Climb the ladder by spotting the pattern: 2 -> 4 -> 6 -> ?",
        options: ["7", "8", "9", "10"],
        correctAnswer: "8",
        explanation: "The pattern counts by 2 each time.",
      },
      {
        type: "Word Scramble",
        title: "Unscramble the Word",
        prompt: "Unscramble this word: TAC",
        options: ["Act", "Cat", "Cart", "Tag"],
        correctAnswer: "Cat",
        explanation: "TAC can be rearranged to spell CAT.",
      },
      {
        type: "Mini Riddle",
        title: "Tiny Riddle",
        prompt: "Solve the riddle: I am yellow, bright, and shine in the sky. What am I?",
        options: ["Moon", "Sun", "Cloud", "Starfish"],
        correctAnswer: "Sun",
        explanation: "The sun shines brightly in the sky during the day.",
      },
    ],
  },
  {
    maxAge: 12,
    challenges: [
      {
        type: "Pattern Puzzle",
        title: "Letter Hop",
        prompt: "Hop over one letter each time: A -> C -> E -> G -> ?",
        options: ["H", "I", "J", "K"],
        correctAnswer: "I",
        explanation: "The pattern skips one letter each time.",
      },
      {
        type: "Odd One Out",
        title: "Odd One Out",
        prompt: "Pick the one that does not belong with the others.",
        options: ["Triangle", "Square", "Circle", "Banana"],
        correctAnswer: "Banana",
        explanation: "Triangle, square, and circle are shapes. Banana is a fruit.",
      },
      {
        type: "Memory Puzzle",
        title: "Remember the Pair",
        prompt: "Remember this pair: STAR = SKY. Which pair matches it best?",
        options: ["Fish = Water", "Book = Spoon", "Tree = Cloud", "Shoe = Moon"],
        correctAnswer: "Fish = Water",
        explanation: "A star belongs in the sky, and a fish belongs in water.",
      },
    ],
  },
  {
    maxAge: 16,
    challenges: [
      {
        type: "Logic Puzzle",
        title: "Missing Number",
        prompt: "Solve the number chain: 3 -> 6 -> 12 -> 24 -> ?",
        options: ["30", "36", "48", "72"],
        correctAnswer: "48",
        explanation: "Each number doubles to make the next number.",
      },
      {
        type: "Word Scramble",
        title: "Unscramble the Word",
        prompt: "Unscramble this word: CNESECI",
        options: ["Science", "Silence", "Scenic", "Sense"],
        correctAnswer: "Science",
        explanation: "CNESECI rearranges to SCIENCE.",
      },
      {
        type: "Mini Riddle",
        title: "Mini Riddle",
        prompt: "Solve the riddle: I speak without a mouth and repeat what you say. What am I?",
        options: ["Echo", "Shadow", "Mirror", "Clock"],
        correctAnswer: "Echo",
        explanation: "An echo is a repeated sound.",
      },
    ],
  },
  {
    maxAge: Number.POSITIVE_INFINITY,
    challenges: [
      {
        type: "Pattern Puzzle",
        title: "Pattern Sprint",
        prompt: "Sprint through the pattern: 1 -> 1 -> 2 -> 3 -> 5 -> 8 -> ?",
        options: ["10", "11", "12", "13"],
        correctAnswer: "13",
        explanation: "Each number is the sum of the two before it.",
      },
      {
        type: "Odd One Out",
        title: "Odd One Out",
        prompt: "Pick the one that breaks the set.",
        options: ["Mercury", "Venus", "Jupiter", "Compass"],
        correctAnswer: "Compass",
        explanation: "Mercury, Venus, and Jupiter are planets. A compass is a tool.",
      },
      {
        type: "Mini Riddle",
        title: "Mini Riddle",
        prompt: "Solve the riddle: I have keys but open no locks. What am I?",
        options: ["Piano", "Door", "Map", "Lantern"],
        correctAnswer: "Piano",
        explanation: "A piano has keys, but they are used to play music.",
      },
    ],
  },
];

function bonusChallenges(age: number): StoredBonusChallenge[] {
  return (
    bonusChallengeSets.find((set) => age <= set.maxAge)?.challenges ??
    bonusChallengeSets[0].challenges
  );
}

function pickBonusChallenge(age: number, challengeId: string): StoredBonusChallenge {
  const choices = bonusChallenges(age);
  const seed = Array.from(challengeId).reduce((sum, char) => sum + char.charCodeAt(0), age);
  return choices[seed % choices.length];
}

function clientBonusChallenge(challenge: StoredBonusChallenge): ClientBonusChallenge {
  return {
    type: challenge.type,
    title: challenge.title,
    prompt: challenge.prompt,
    options: challenge.options,
  };
}

function isMissingBonusColumnError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const maybeError = error as { code?: string; message?: string };
  const message = maybeError.message ?? "";
  return (
    maybeError.code === "PGRST204" ||
    maybeError.code === "42703" ||
    (message.includes("bonus_") && message.includes("schema cache"))
  );
}

async function generateQuestions(
  age: number,
  excludedQuestions: Set<string>,
  seed: string,
): Promise<StoredQuestion[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return fallbackQuestions(age, excludedQuestions, seed);

  const categories = [
    "logic",
    "general knowledge",
    "science",
    "vocabulary",
    "fun facts",
    "reasoning",
  ];
  const avoidList = [...excludedQuestions].slice(-80);
  const prompt = `Generate exactly 6 multiple-choice quiz questions for a user aged ${age}.
Difficulty: ${difficultyLabel(age)}.
Mix categories across these: ${categories.join(", ")}. Use a different category for each of the 6 questions when possible.
Requirements: age appropriate, educational, positive, family-friendly, safe. Four answer choices per question. Exactly one correct answer. Include a short explanation suitable for the age.
Every question must be new for this user. Do NOT repeat or closely paraphrase any previous question listed below.
Previous questions to avoid:
${avoidList.length > 0 ? avoidList.map((q) => `- ${q}`).join("\n") : "- None yet"}

Return ONLY raw JSON (no markdown, no commentary) in this exact shape:
{"questions":[{"question":"","options":["","","",""],"correctAnswer":"","explanation":""}]}
The "correctAnswer" string MUST exactly match one of the four option strings.`;

  let text: string;
  try {
    text = await generateQuestionsWithOpenAI(prompt, apiKey);
  } catch (error) {
    console.warn("[OpenAI] Falling back to local question generation.", error);
    return fallbackQuestions(age, excludedQuestions, seed);
  }

  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "");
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
  const freshQuestions = result.questions.filter(
    (question) => !excludedQuestions.has(normalizeQuestionText(question.question)),
  );
  if (freshQuestions.length >= 6) return freshQuestions.slice(0, 6);

  return [
    ...freshQuestions,
    ...fallbackQuestions(
      age,
      new Set([
        ...excludedQuestions,
        ...freshQuestions.map((question) => normalizeQuestionText(question.question)),
      ]),
      seed,
    ),
  ].slice(0, 6);
}

/** Client-safe view of a question (no answer / explanation). */
export type ClientQuestion = { index: number; question: string; options: string[] };
export type ClientBonusChallenge = {
  type: StoredBonusChallenge["type"];
  title: string;
  prompt: string;
  options: string[];
};

export type BonusUnlock = {
  unlocked: true;
  remainingSeconds: number;
  bonusPointsPossible: number;
  challenge: ClientBonusChallenge;
};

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

async function getPreviouslySeenQuestionTexts(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase
    .from("challenges")
    .select("questions")
    .eq("user_id", userId)
    .not("completed_at", "is", null)
    .order("challenge_date", { ascending: true });
  if (error) throw error;

  const seen = new Set<string>();
  for (const row of data ?? []) {
    const questions = row.questions as StoredQuestion[] | null;
    for (const question of questions ?? []) {
      seen.add(normalizeQuestionText(question.question));
    }
  }
  return seen;
}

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

    const previouslySeen = await getPreviouslySeenQuestionTexts(supabase, userId);
    const questions = await generateQuestions(profile.age, previouslySeen, `${userId}:${today}`);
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
  bonus: BonusUnlock | null;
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

    const { error: clearHistErr } = await supabase
      .from("question_history")
      .delete()
      .eq("challenge_id", challenge.id);
    if (clearHistErr) throw clearHistErr;

    const { error: histErr } = await supabase.from("question_history").insert(rows);
    if (histErr) throw histErr;

    const completedAt = new Date().toISOString();
    const remainingSeconds = Math.max(0, TOTAL_CHALLENGE_SECONDS - data.timeTakenSeconds);
    const hasPerfectScore = correct === 6;
    const bonusPointsPossible =
      hasPerfectScore && remainingSeconds > 0 ? Math.max(1, Math.floor(remainingSeconds / 60)) : 0;
    let bonusChallenge: StoredBonusChallenge | null = null;
    if (hasPerfectScore && bonusPointsPossible >= 1) {
      const { data: ageProfile, error: ageErr } = await supabase
        .from("profiles")
        .select("age")
        .eq("id", userId)
        .single();
      if (ageErr) throw ageErr;
      bonusChallenge = pickBonusChallenge(ageProfile.age, challenge.id);
    }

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

    if (bonusChallenge) {
      const { error: bonusErr } = await supabase
        .from("challenges")
        .update({
          bonus_challenge: bonusChallenge,
          bonus_points_possible: bonusPointsPossible,
          bonus_points_earned: 0,
          bonus_correct: false,
        })
        .eq("id", challenge.id);
      if (bonusErr) {
        if (!isMissingBonusColumnError(bonusErr)) throw bonusErr;
      }
    }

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
      bonus: bonusChallenge
        ? {
            unlocked: true,
            remainingSeconds,
            bonusPointsPossible,
            challenge: clientBonusChallenge(bonusChallenge),
          }
        : null,
    };
  });

const SubmitBonusSchema = z.object({
  challengeId: z.string().uuid(),
  selectedAnswer: z.string().min(1),
  submittedBeforeTimeout: z.boolean().optional(),
});

const ExpireBonusSchema = z.object({
  challengeId: z.string().uuid(),
});

export type SubmitBonusChallengeResponse = {
  challengeId: string;
  correct: boolean;
  bonusPointsEarned: number;
  totalPoints: number;
  explanation: string | null;
};

export const submitBonusChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SubmitBonusSchema.parse(input))
  .handler(async ({ data, context }): Promise<SubmitBonusChallengeResponse> => {
    const { supabase, userId } = context;

    const { data: challenge, error: cErr } = await supabase
      .from("challenges")
      .select("id, user_id, started_at, completed_at, score, time_taken_seconds, points_earned")
      .eq("id", data.challengeId)
      .single();
    if (cErr) throw cErr;
    if (challenge.user_id !== userId) throw new Error("Forbidden");
    if (!challenge.completed_at) throw new Error("Finish the daily challenge first.");

    const { data: bonusData, error: bonusReadErr } = await supabase
      .from("challenges")
      .select("bonus_challenge, bonus_completed_at, bonus_points_possible")
      .eq("id", data.challengeId)
      .maybeSingle();
    if (bonusReadErr && !isMissingBonusColumnError(bonusReadErr)) throw bonusReadErr;
    if (bonusData?.bonus_completed_at) throw new Error("Bonus challenge already submitted.");

    const remainingSeconds = Math.max(
      0,
      TOTAL_CHALLENGE_SECONDS - (challenge.time_taken_seconds ?? TOTAL_CHALLENGE_SECONDS),
    );
    if ((challenge.score ?? 0) !== 6) {
      throw new Error("Bonus puzzle is only available after a perfect score.");
    }
    const fallbackBonusPointsPossible = Math.floor(remainingSeconds / 60);
    if ((bonusData?.bonus_points_possible ?? fallbackBonusPointsPossible) < 1) {
      throw new Error("No bonus challenge is available.");
    }

    const bonus =
      (bonusData?.bonus_challenge as StoredBonusChallenge | null | undefined) ??
      (await (async () => {
        const { data: profile, error: profileErr } = await supabase
          .from("profiles")
          .select("age")
          .eq("id", userId)
          .single();
        if (profileErr) throw profileErr;
        return pickBonusChallenge(profile.age, challenge.id);
      })());
    const deadlineMs = Date.parse(challenge.started_at) + TOTAL_CHALLENGE_SECONDS * 1000;
    const submittedAt = new Date();
    const submittedAtIso = submittedAt.toISOString();
    const isExpired =
      data.submittedBeforeTimeout === true ? false : submittedAt.getTime() > deadlineMs;
    const alreadyAwarded = (challenge.points_earned ?? 0) > (challenge.score ?? 0);
    const isCorrect = !alreadyAwarded && !isExpired && data.selectedAnswer === bonus.correctAnswer;
    const bonusPointsPossible = bonusData?.bonus_points_possible ?? fallbackBonusPointsPossible;
    const bonusPointsEarned = isCorrect ? bonusPointsPossible : 0;
    const quizPoints = challenge.score ?? 0;

    const { error: pointsErr } = await supabase
      .from("challenges")
      .update({
        points_earned: Math.max(
          challenge.points_earned ?? quizPoints,
          quizPoints + bonusPointsEarned,
        ),
      })
      .eq("id", challenge.id);
    if (pointsErr) throw pointsErr;

    const { error: updErr } = await supabase
      .from("challenges")
      .update({
        bonus_challenge: bonus,
        bonus_selected_answer: data.selectedAnswer,
        bonus_correct: isCorrect,
        bonus_points_earned: bonusPointsEarned,
        bonus_completed_at: submittedAtIso,
        bonus_points_possible: bonusPointsPossible,
      })
      .eq("id", challenge.id);
    if (updErr && !isMissingBonusColumnError(updErr)) throw updErr;

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("total_points, age")
      .eq("id", userId)
      .single();
    if (pErr) throw pErr;

    const nextTotalPoints = profile.total_points + bonusPointsEarned;
    if (bonusPointsEarned > 0) {
      const { error: upErr } = await supabase
        .from("profiles")
        .update({ total_points: nextTotalPoints })
        .eq("id", userId);
      if (upErr) throw upErr;
    }

    return {
      challengeId: challenge.id,
      correct: isCorrect,
      bonusPointsEarned,
      totalPoints: nextTotalPoints,
      explanation: isExpired ? "Time ran out before the bonus was completed." : bonus.explanation,
    };
  });

export const expireBonusChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ExpireBonusSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: challenge, error: cErr } = await supabase
      .from("challenges")
      .select("id, user_id, score, points_earned")
      .eq("id", data.challengeId)
      .single();
    if (cErr) throw cErr;
    if (challenge.user_id !== userId) throw new Error("Forbidden");

    const quizPoints = challenge.score ?? 0;
    const { error: pointsErr } = await supabase
      .from("challenges")
      .update({ points_earned: Math.max(challenge.points_earned ?? quizPoints, quizPoints) })
      .eq("id", challenge.id);
    if (pointsErr) throw pointsErr;

    const { error: bonusErr } = await supabase
      .from("challenges")
      .update({
        bonus_correct: false,
        bonus_points_earned: 0,
        bonus_completed_at: null,
      })
      .eq("id", challenge.id);
    if (bonusErr && !isMissingBonusColumnError(bonusErr)) throw bonusErr;

    return {
      challengeId: challenge.id,
      expired: true,
      bonusPointsEarned: 0,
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
      .select(
        "id, user_id, score, started_at, time_taken_seconds, completed_at, questions_attempted, correct_answers, points_earned",
      )
      .eq("id", data.challengeId)
      .single();
    if (error) throw error;
    if (challenge.user_id !== userId) throw new Error("Forbidden");

    const { data: bonusData, error: bonusErr } = await supabase
      .from("challenges")
      .select(
        "bonus_challenge, bonus_selected_answer, bonus_correct, bonus_points_possible, bonus_points_earned, bonus_completed_at",
      )
      .eq("id", data.challengeId)
      .maybeSingle();
    if (bonusErr && !isMissingBonusColumnError(bonusErr)) throw bonusErr;

    const { data: history, error: hErr } = await supabase
      .from("question_history")
      .select(
        "question_index, question, options, selected_answer, correct_answer, is_correct, explanation",
      )
      .eq("challenge_id", challenge.id)
      .order("question_index");
    if (hErr) throw hErr;

    const { data: profile, error: pErr } = await supabase
      .from("profiles")
      .select("total_points, age")
      .eq("id", userId)
      .single();
    if (pErr) throw pErr;

    const dedupedHistory = Array.from(
      new Map((history ?? []).map((item) => [item.question_index, item])).values(),
    ).sort((a, b) => a.question_index - b.question_index);
    const quizPoints = challenge.score ?? 0;
    const inferredRemainingSeconds = Math.max(
      0,
      TOTAL_CHALLENGE_SECONDS - (challenge.time_taken_seconds ?? TOTAL_CHALLENGE_SECONDS),
    );
    const hasPerfectScore = quizPoints === 6;
    const inferredBonusPointsPossible =
      hasPerfectScore && inferredRemainingSeconds > 0
        ? Math.max(1, Math.floor(inferredRemainingSeconds / 60))
        : 0;
    const storedBonus =
      (bonusData?.bonus_challenge as StoredBonusChallenge | null | undefined) ?? null;
    const bonus =
      hasPerfectScore && storedBonus
        ? storedBonus
        : hasPerfectScore && inferredBonusPointsPossible >= 1
          ? pickBonusChallenge(profile.age, challenge.id)
          : null;
    const bonusPointsPossible = hasPerfectScore
      ? (bonusData?.bonus_points_possible ?? inferredBonusPointsPossible)
      : 0;
    const inferredBonusPointsEarned = Math.max(
      0,
      (challenge.points_earned ?? quizPoints) - quizPoints,
    );
    const bonusPointsEarned = hasPerfectScore
      ? (bonusData?.bonus_points_earned ?? inferredBonusPointsEarned)
      : 0;
    const bonusPuzzleUnlocked = hasPerfectScore && bonusPointsPossible >= 1 && bonus !== null;
    const bonusAnswered = bonusData?.bonus_selected_answer != null;
    const bonusSubmissionTime = bonusData?.bonus_completed_at
      ? Date.parse(bonusData.bonus_completed_at)
      : null;
    const bonusDeadline = Date.parse(challenge.started_at) + TOTAL_CHALLENGE_SECONDS * 1000;
    const bonusCompletedWithinTime =
      bonusPuzzleUnlocked &&
      bonusAnswered &&
      (bonusSubmissionTime === null ||
        bonusSubmissionTime <= bonusDeadline ||
        bonusPointsEarned === 0);
    const bonusPuzzleCorrect =
      bonusPuzzleUnlocked && (bonusData?.bonus_correct ?? bonusPointsEarned > 0);
    const bonusStatus = !bonusPuzzleUnlocked
      ? "locked"
      : bonusCompletedWithinTime
        ? bonusPuzzleCorrect
          ? "earned"
          : "missed"
        : "available";
    const finalScore = quizPoints + bonusPointsEarned;

    return {
      challengeId: challenge.id,
      score: quizPoints,
      timeTakenSeconds: challenge.time_taken_seconds ?? 0,
      correct: challenge.correct_answers,
      incorrect: (challenge.questions_attempted ?? 0) - challenge.correct_answers,
      skipped: 6 - (challenge.questions_attempted ?? 0),
      completedAt: challenge.completed_at,
      questions: dedupedHistory.map((h) => ({
        index: h.question_index,
        question: h.question,
        options: h.options as string[],
        selectedAnswer: h.selected_answer,
        correctAnswer: h.correct_answer,
        isCorrect: h.is_correct,
        explanation: h.explanation,
      })),
      quizPoints,
      bonusChallenge: bonus ? clientBonusChallenge(bonus) : null,
      bonusStatus,
      bonusPuzzleUnlocked,
      bonusCompletedWithinTime,
      bonusPuzzleCorrect,
      bonusSelectedAnswer: bonusData?.bonus_selected_answer ?? null,
      bonusCorrectAnswer: bonus?.correctAnswer ?? null,
      bonusExplanation: bonus?.explanation ?? null,
      bonusPointsPossible,
      bonusPointsEarned,
      finalScore,
      totalPointsEarnedToday: finalScore,
      lifetimePoints: profile.total_points,
    };
  });
