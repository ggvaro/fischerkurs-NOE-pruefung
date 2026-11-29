export type Topic = 'recht' | 'biologie' | 'arten' | 'gewaesser' | 'geraete';

export interface Question {
  id: number;
  number: number;
  topic: Topic;
  question: string;
  answer: string;
}

export type Verdict = 'c' | 'w';

export interface QuestionProgress {
  c: number; // times answered correctly
  w: number; // times answered wrong
  last: Verdict;
  box: number; // Leitner box 0..4 (higher = better known)
  due: number; // epoch ms when the question should be asked again
}

export type ProgressMap = Record<number, QuestionProgress>;

export const TOPICS: ReadonlyArray<{ key: Topic; label: string }> = [
  { key: 'recht', label: 'Recht & Regeln' },
  { key: 'biologie', label: 'Fischbiologie' },
  { key: 'arten', label: 'Fischarten & Krebse' },
  { key: 'gewaesser', label: 'Gewässer & Ökologie' },
  { key: 'geraete', label: 'Gerätekunde' },
];

export const topicLabel = (t: Topic): string => TOPICS.find((x) => x.key === t)?.label ?? t;

// ---------- spaced repetition (Leitner boxes) ----------

export const DAY = 24 * 60 * 60 * 1000;
/** Days until a question is due again, per box. Box 0 = ask again right away. */
export const BOX_DAYS: ReadonlyArray<number> = [0, 1, 3, 7, 21];
export const MASTERED_BOX = 2;

export function nextState(old: QuestionProgress | undefined, verdict: Verdict, now: number): QuestionProgress {
  const box = verdict === 'c' ? Math.min((old?.box ?? 0) + 1, BOX_DAYS.length - 1) : 0;
  return {
    c: (old?.c ?? 0) + (verdict === 'c' ? 1 : 0),
    w: (old?.w ?? 0) + (verdict === 'w' ? 1 : 0),
    last: verdict,
    box,
    due: now + BOX_DAYS[box] * DAY,
  };
}

/** Upgrades progress saved by the first version (no box/due) so nothing is lost. */
export function normalizeProgress(p: Partial<QuestionProgress> & { last: Verdict }): QuestionProgress {
  return {
    c: p.c ?? 0,
    w: p.w ?? 0,
    last: p.last,
    box: p.box ?? (p.last === 'c' ? 1 : 0),
    due: p.due ?? 0,
  };
}

export const isDue = (p: QuestionProgress | undefined, now: number): boolean => !!p && p.due <= now;

// ---------- decks ----------

export type Mode = 'smart' | 'learn' | 'weak' | 'exam';

export interface DeckOptions {
  mode: Mode;
  topics: ReadonlyArray<Topic>;
  from: number | null;
  to: number | null;
  size: number;
}

export function shuffle<T>(items: readonly T[], rnd: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Questions that match the topic/range filter (before mode-specific selection). */
export function filterPool(all: readonly Question[], o: Pick<DeckOptions, 'topics' | 'from' | 'to'>): Question[] {
  const from = o.from ?? -Infinity;
  const to = o.to ?? Infinity;
  return all.filter((q) => o.topics.includes(q.topic) && q.number >= from && q.number <= to);
}

/** Questions the "smart" mode would ask: due reviews (weakest box first), then new ones. */
export function smartCandidates(pool: readonly Question[], progress: ProgressMap, now: number, rnd = Math.random): Question[] {
  const reviews = shuffle(pool.filter((q) => isDue(progress[q.id], now)), rnd).sort(
    (a, b) => progress[a.id].box - progress[b.id].box,
  );
  const fresh = shuffle(pool.filter((q) => !progress[q.id]), rnd);
  return [...reviews, ...fresh];
}

export function buildDeck(
  all: readonly Question[],
  o: DeckOptions,
  progress: ProgressMap,
  rnd: () => number = Math.random,
  now: number = Date.now(),
): Question[] {
  const pool = filterPool(all, o);
  const size = Math.max(1, o.size);
  switch (o.mode) {
    case 'smart':
      return smartCandidates(pool, progress, now, rnd).slice(0, size);
    case 'weak':
      return shuffle(pool.filter((q) => progress[q.id]?.last === 'w'), rnd);
    case 'exam':
      return shuffle(pool, rnd).slice(0, size);
    default:
      return shuffle(pool, rnd);
  }
}

export function percent(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

// ---------- typed answer: keyword check ----------

const STOP = new Set(
  ('der die das den dem des ein eine einer einen eines und oder mit von vor für auf aus bei nach zum zur dass ist sind ' +
    'wird werden nicht durch ins im in an am als wie ohne über unter zwischen auch nur bis wenn sich sie er es').split(' '),
);

const norm = (s: string): string =>
  s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');

const isKeyword = (w: string): boolean => /\d/.test(w) || (w.length >= 4 && !STOP.has(norm(w)));

function sameWord(typed: string, key: string): boolean {
  if (typed === key) return true;
  if (/\d/.test(key) || Math.min(typed.length, key.length) < 4) return false;
  const n = Math.min(6, typed.length, key.length);
  return Math.abs(typed.length - key.length) <= 3 && typed.slice(0, n) === key.slice(0, n);
}

export interface AnswerPart {
  text: string;
  keyword: boolean;
  hit: boolean;
}

export interface AnswerMatch {
  parts: AnswerPart[];
  hits: number;
  total: number;
}

/** Marks which key words of the correct answer also appear in what the user typed. */
export function matchAnswer(answer: string, typed: string): AnswerMatch {
  const typedWords = (typed.match(/[\p{L}\d]+/gu) ?? []).map(norm);
  const parts: AnswerPart[] = [];
  let hits = 0;
  let total = 0;
  for (const chunk of answer.split(/([\p{L}\d]+)/u)) {
    if (chunk === '') continue;
    const keyword = /^[\p{L}\d]+$/u.test(chunk) && isKeyword(chunk);
    const hit = keyword && typedWords.some((t) => sameWord(t, norm(chunk)));
    if (keyword) {
      total++;
      if (hit) hits++;
    }
    parts.push({ text: chunk, keyword, hit });
  }
  return { parts, hits, total };
}
