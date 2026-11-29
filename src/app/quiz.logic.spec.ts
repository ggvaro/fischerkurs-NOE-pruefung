import { DAY, ProgressMap, Question, buildDeck, filterPool, matchAnswer, nextState, normalizeProgress, percent, shuffle } from './quiz.logic';

const q = (id: number, topic: Question['topic']): Question => ({ id, number: id, topic, question: `q${id}`, answer: `a${id}` });
const ALL = [q(1, 'recht'), q(2, 'recht'), q(3, 'biologie'), q(4, 'arten'), q(5, 'geraete')];
const base = { mode: 'learn' as const, topics: ['recht', 'biologie', 'arten', 'gewaesser', 'geraete'] as const, from: null, to: null, size: 20 };
const NOW = 1_000_000_000_000;
const prog = (box: number, due: number, last: 'c' | 'w' = 'c') => ({ c: 1, w: 0, last, box, due });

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
    const p: ProgressMap = { 1: prog(0, 0, 'w'), 2: prog(1, 0, 'c') };
    expect(buildDeck(ALL, { ...base, mode: 'weak' }, p).map((x) => x.id)).toEqual([1]);
  });

  it('exam mode limits the deck size', () => {
    expect(buildDeck(ALL, { ...base, mode: 'exam', size: 3 }, {}).length).toBe(3);
  });

  it('percent handles empty totals', () => {
    expect(percent(0, 0)).toBe(0);
    expect(percent(1, 3)).toBe(33);
  });

  describe('spaced repetition', () => {
    it('moves up a box when correct and schedules the next review', () => {
      const s = nextState(undefined, 'c', NOW);
      expect(s.box).toBe(1);
      expect(s.due).toBe(NOW + 1 * DAY);
      expect(nextState(s, 'c', NOW).box).toBe(2);
    });

    it('drops back to box 0 and is due immediately when wrong', () => {
      const s = nextState(prog(3, NOW + 7 * DAY), 'w', NOW);
      expect(s.box).toBe(0);
      expect(s.due).toBe(NOW);
      expect(s.w).toBe(1);
    });

    it('caps at the highest box', () => {
      expect(nextState(prog(4, 0), 'c', NOW).box).toBe(4);
    });

    it('upgrades progress saved before boxes existed', () => {
      expect(normalizeProgress({ c: 2, w: 1, last: 'c' })).toEqual({ c: 2, w: 1, last: 'c', box: 1, due: 0 });
      expect(normalizeProgress({ c: 0, w: 1, last: 'w' }).box).toBe(0);
    });

    it('smart mode asks due reviews (weakest box first), then new questions, skips not-yet-due', () => {
      const p: ProgressMap = {
        1: prog(2, NOW - 1), // due
        2: prog(0, NOW - 1, 'w'), // due, weaker box
        3: prog(3, NOW + DAY), // not due yet
      };
      const ids = buildDeck(ALL, { ...base, mode: 'smart' }, p, Math.random, NOW).map((x) => x.id);
      expect(ids.slice(0, 2)).toEqual([2, 1]);
      expect(ids).not.toContain(3);
      expect(ids.slice(2).sort()).toEqual([4, 5]);
    });

    it('smart mode respects the session size', () => {
      expect(buildDeck(ALL, { ...base, mode: 'smart', size: 2 }, {}, Math.random, NOW).length).toBe(2);
    });
  });

  describe('matchAnswer', () => {
    const hits = (a: string, t: string) => matchAnswer(a, t).hits;

    it('counts key words found in the typed answer, ignoring case and umlauts', () => {
      const m = matchAnswer('Zum Druckausgleich in verschiedenen Wassertiefen', 'druckausgleich bei wassertiefe');
      expect(m.total).toBe(3);
      expect(m.hits).toBe(2); // Druckausgleich + Wassertiefen~Wassertiefe
    });

    it('matches numbers exactly and ignores filler words', () => {
      expect(matchAnswer('Für 30 Tage ab Ausfolgedatum', '30').total).toBe(3); // 30, Tage, Ausfolgedatum
      expect(hits('Für 30 Tage ab Ausfolgedatum', '30 tage')).toBe(2);
      expect(hits('Für 30 Tage', '300')).toBe(0);
    });

    it('treats ä/ö/ü/ß like their plain letters', () => {
      expect(hits('Größe und Gewässer', 'grosse gewasser')).toBe(2);
    });

    it('rebuilds the original text from its parts', () => {
      const a = 'Nein, es ist verboten (Gesetz 2001)';
      expect(matchAnswer(a, 'x').parts.map((p) => p.text).join('')).toBe(a);
    });
  });
});
