const KEY_SOLVED = 'bp_solved_v1';
const KEY_BLITZ_BEST = 'bp_blitz_best_v1';
const KEY_SOUND = 'bp_sound_v1';
const KEY_PROJECTOR = 'bp_projector_v1';
const KEY_THEORY = 'bp_theory_v1';
const KEY_PROBLEMS = 'bp_problems_v1';
const KEY_EXAMS = 'bp_exams_v1';

export interface BlitzBestScore {
  score: number;
  timeMs: number;
  mistakes: number;
  updatedAt: number;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable in restricted webviews or private mode
  }
}

function readStringArray(key: string): string[] {
  const raw = safeGet(key);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function getSolvedCases(): string[] {
  return readStringArray(KEY_SOLVED);
}

export function markCaseSolved(caseId: string): string[] {
  const current = getSolvedCases();
  if (current.includes(caseId)) return current;
  const next = [...current, caseId];
  safeSet(KEY_SOLVED, JSON.stringify(next));
  return next;
}

export function getStudiedTheory(): string[] {
  return readStringArray(KEY_THEORY);
}

export function toggleStudiedTheory(topicId: string): string[] {
  const current = getStudiedTheory();
  const next = current.includes(topicId)
    ? current.filter((id) => id !== topicId)
    : [...current, topicId];
  safeSet(KEY_THEORY, JSON.stringify(next));
  return next;
}

export function getSolvedProblems(): string[] {
  return readStringArray(KEY_PROBLEMS);
}

export function markProblemSolved(problemId: string): string[] {
  const current = getSolvedProblems();
  if (current.includes(problemId)) return current;
  const next = [...current, problemId];
  safeSet(KEY_PROBLEMS, JSON.stringify(next));
  return next;
}

export function getExamBestScores(): Record<string, number> {
  const raw = safeGet(KEY_EXAMS);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        result[k] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveExamBestScore(
  ticketId: string,
  score: number
): Record<string, number> {
  const prev = getExamBestScores();
  if (!Number.isFinite(score)) return prev;
  const prevBest = prev[ticketId];
  if (prevBest !== undefined && score <= prevBest) {
    return prev;
  }
  const next: Record<string, number> = {
    ...prev,
    [ticketId]: score,
  };
  safeSet(KEY_EXAMS, JSON.stringify(next));
  return next;
}

export function getBestBlitzScore(): BlitzBestScore | null {
  const raw = safeGet(KEY_BLITZ_BEST);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as BlitzBestScore).score === 'number' &&
      typeof (parsed as BlitzBestScore).timeMs === 'number' &&
      typeof (parsed as BlitzBestScore).mistakes === 'number'
    ) {
      return parsed as BlitzBestScore;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveBestBlitzScore(candidate: BlitzBestScore): BlitzBestScore {
  const prev = getBestBlitzScore();
  const isBetter =
    !prev ||
    candidate.score > prev.score ||
    (candidate.score === prev.score && candidate.timeMs < prev.timeMs);

  if (!isBetter && prev) {
    return prev;
  }
  safeSet(KEY_BLITZ_BEST, JSON.stringify(candidate));
  return candidate;
}

export function getSoundEnabled(): boolean {
  return safeGet(KEY_SOUND) === '1';
}

export function setSoundEnabled(enabled: boolean): void {
  safeSet(KEY_SOUND, enabled ? '1' : '0');
}

export function getProjectorMode(): boolean {
  return safeGet(KEY_PROJECTOR) === '1';
}

export function setProjectorMode(enabled: boolean): void {
  safeSet(KEY_PROJECTOR, enabled ? '1' : '0');
}
