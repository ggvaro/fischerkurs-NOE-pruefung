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

export type Mode = 'learn' | 'weak' | 'exam';

export interface DeckOptions {
  mode: Mode;
  topics: ReadonlyArray<Topic>;
  from: number | null;
  to: number | null;
  examSize: number;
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

export function buildDeck(
  all: readonly Question[],
  o: DeckOptions,
  progress: ProgressMap,
  rnd: () => number = Math.random,
): Question[] {
  let pool = filterPool(all, o);
  if (o.mode === 'weak') {
    pool = pool.filter((q) => progress[q.id]?.last === 'w');
  }
  const deck = shuffle(pool, rnd);
  return o.mode === 'exam' ? deck.slice(0, Math.max(1, o.examSize)) : deck;
}

export function percent(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}
