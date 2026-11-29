import { ProgressMap, Question, buildDeck, filterPool, percent, shuffle } from './quiz.logic';

const q = (id: number, topic: Question['topic']): Question => ({ id, number: id, topic, question: `q${id}`, answer: `a${id}` });
const ALL = [q(1, 'recht'), q(2, 'recht'), q(3, 'biologie'), q(4, 'arten'), q(5, 'geraete')];
const base = { mode: 'learn' as const, topics: ['recht', 'biologie', 'arten', 'gewaesser', 'geraete'] as const, from: null, to: null, examSize: 20 };

describe('quiz.logic', () => {
  it('shuffle keeps all items and does not mutate the input', () => {
    const src = [1, 2, 3, 4, 5];
    const out = shuffle(src);
    expect(out.slice().sort()).toEqual(src);
    expect(src).toEqual([1, 2, 3, 4, 5]);
  });

  it('filters by topic and number range', () => {
    expect(filterPool(ALL, { topics: ['recht'], from: null, to: null }).map((x) => x.id)).toEqual([1, 2]);
    expect(filterPool(ALL, { ...base, from: 2, to: 4 }).map((x) => x.id)).toEqual([2, 3, 4]);
  });

  it('weak mode only returns questions whose last answer was wrong', () => {
    const p: ProgressMap = { 1: { c: 0, w: 1, last: 'w' }, 2: { c: 1, w: 1, last: 'c' } };
    expect(buildDeck(ALL, { ...base, mode: 'weak' }, p).map((x) => x.id)).toEqual([1]);
  });

  it('exam mode limits the deck size', () => {
    expect(buildDeck(ALL, { ...base, mode: 'exam', examSize: 3 }, {}).length).toBe(3);
  });

  it('percent handles empty totals', () => {
    expect(percent(0, 0)).toBe(0);
    expect(percent(1, 3)).toBe(33);
  });
});
