import type { QuizQuestion } from '../types';
import { lsGet, lsSet } from './storage';

export const QUIZ_INACTIVITY_VANISH_MS = 2 * 60 * 1000; // 2 minutes after completion
export const QUIZ_DAILY_COUNT = 2;

export interface DailyQuizUserState {
  date: string;
  promptDismissed: boolean;
  answered: Record<string, number>;
  completedAt: number | null;
  vanished: boolean;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithSeed<T>(items: readonly T[], seedStr: string): T[] {
  const arr = [...items];
  const rand = mulberry32(hashSeed(seedStr));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function shuffleQuestionOptions(q: QuizQuestion, seedStr: string): QuizQuestion {
  const order = shuffleWithSeed([0, 1, 2, 3], `${seedStr}|opts|${q.id}`);
  const optsEn: [string, string, string, string] = [
    q.optsEn[order[0]],
    q.optsEn[order[1]],
    q.optsEn[order[2]],
    q.optsEn[order[3]],
  ];
  const optsBn: [string, string, string, string] | undefined =
    q.optsBn && q.optsBn.length === 4
      ? [
          q.optsBn[order[0]],
          q.optsBn[order[1]],
          q.optsBn[order[2]],
          q.optsBn[order[3]],
        ]
      : undefined;
  const newAns = order.indexOf(q.ans);
  return {
    ...q,
    optsEn,
    ...(optsBn ? { optsBn } : {}),
    ans: newAns >= 0 ? newAns : q.ans,
  };
}

/**
 * Periodically shuffles the combined Quality + Measurements/60-inch Tape bank each day,
 * then selects 2 questions uniquely & randomly for each user (with shuffled option order).
 */
export function getDailyQuizQuestions(
  builtinBank: readonly QuizQuestion[],
  customBank: readonly QuizQuestion[] | undefined,
  dateStr: string,
  userKey: string,
  count: number = QUIZ_DAILY_COUNT,
): QuizQuestion[] {
  const combined = [...builtinBank, ...(customBank || [])];
  if (!combined.length) return [];

  // Periodic daily pool shuffle + per-user random pick
  const dailyShuffled = shuffleWithSeed(combined, `daily-pool|${dateStr}`);
  const userShuffled = shuffleWithSeed(dailyShuffled, `user|${dateStr}|${userKey || 'guest'}`);

  const tape = userShuffled.filter((q) => q.cat === 'tape');
  const quality = userShuffled.filter((q) => q.cat === 'quality');
  const picked: QuizQuestion[] = [];

  if (count >= 2 && tape.length > 0 && quality.length > 0) {
    picked.push(tape[0], quality[0]);
    for (const q of userShuffled) {
      if (picked.length >= count) break;
      if (!picked.some((x) => x.id === q.id)) picked.push(q);
    }
    const ordered = shuffleWithSeed(picked, `order|${dateStr}|${userKey}`);
    return ordered.map((q) => shuffleQuestionOptions(q, `daily|${dateStr}|${userKey}`));
  }

  return userShuffled
    .slice(0, Math.min(count, userShuffled.length))
    .map((q) => shuffleQuestionOptions(q, `daily|${dateStr}|${userKey}`));
}

function quizStorageKey(userKey: string): string {
  return `qlt-quiz:${(userKey || 'anon').toLowerCase()}`;
}

export function blankDailyQuizState(dateStr: string): DailyQuizUserState {
  return {
    date: dateStr,
    promptDismissed: false,
    answered: {},
    completedAt: null,
    vanished: false,
  };
}

export function loadUserQuizState(userKey: string, today: string): DailyQuizUserState {
  const raw = lsGet(quizStorageKey(userKey));
  if (!raw) return blankDailyQuizState(today);
  try {
    const parsed = JSON.parse(raw) as Partial<DailyQuizUserState>;
    // Automatically resets on a new day so daily quiz appears once each day
    if (!parsed || parsed.date !== today) {
      return blankDailyQuizState(today);
    }
    return {
      date: today,
      promptDismissed: Boolean(parsed.promptDismissed),
      answered:
        parsed.answered && typeof parsed.answered === 'object' ? { ...parsed.answered } : {},
      completedAt: typeof parsed.completedAt === 'number' ? parsed.completedAt : null,
      vanished: Boolean(parsed.vanished),
    };
  } catch {
    return blankDailyQuizState(today);
  }
}

export function saveUserQuizState(userKey: string, state: DailyQuizUserState): void {
  lsSet(quizStorageKey(userKey), JSON.stringify(state));
}

export function isQuizCompleted(
  state: DailyQuizUserState,
  questions: readonly QuizQuestion[],
): boolean {
  if (!questions.length) return false;
  return questions.every((q) => typeof state.answered[q.id] === 'number');
}

export function hasQuizVanished(
  state: DailyQuizUserState,
  nowMs: number = Date.now(),
  inactivityLimitMs: number = QUIZ_INACTIVITY_VANISH_MS,
): boolean {
  if (state.vanished) return true;
  if (state.completedAt !== null && nowMs - state.completedAt >= inactivityLimitMs) {
    return true;
  }
  return false;
}

export function shouldShowDailyQuizPrompt(
  state: DailyQuizUserState,
  questions: readonly QuizQuestion[],
  today: string,
  nowMs: number = Date.now(),
): boolean {
  if (state.date !== today) return true;
  if (state.promptDismissed) return false;
  if (isQuizCompleted(state, questions)) return false;
  if (hasQuizVanished(state, nowMs)) return false;
  return true;
}
