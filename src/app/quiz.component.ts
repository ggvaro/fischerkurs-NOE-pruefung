import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { QuestionService } from './question.service';
import { ProgressService } from './progress.service';
import {
  MASTERED_BOX, Mode, Question, TOPICS, Topic, Verdict, buildDeck, filterPool, isDue, matchAnswer, percent, smartCandidates, topicLabel,
} from './quiz.logic';

type Screen = 'setup' | 'quiz' | 'result';

@Component({
  selector: 'app-quiz',
  templateUrl: './quiz.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuizComponent {
  private readonly questionService = inject(QuestionService);
  private readonly progressService = inject(ProgressService);

  readonly topics = TOPICS;
  readonly topicLabel = topicLabel;
  readonly modes: ReadonlyArray<{ key: Mode; label: string; hint: string }> = [
    { key: 'smart', label: 'Heute lernen', hint: 'Fällige Wiederholungen, dann neue Fragen' },
    { key: 'learn', label: 'Alle Fragen', hint: 'Die ganze Auswahl, gemischt' },
    { key: 'weak', label: 'Fehler wiederholen', hint: 'Nur Fragen, die zuletzt falsch waren' },
    { key: 'exam', label: 'Zufallstest', hint: 'Zufällige Fragen, selbst bewertet – keine echte Prüfungssimulation' },
  ];

  // --- data ---
  readonly all = signal<Question[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  // --- setup form ---
  readonly mode = signal<Mode>('smart');
  readonly selectedTopics = signal<Topic[]>(TOPICS.map((t) => t.key));
  readonly from = signal<number | null>(null);
  readonly to = signal<number | null>(null);
  readonly size = signal(20);

  // --- session ---
  readonly screen = signal<Screen>('setup');
  readonly deck = signal<Question[]>([]);
  readonly index = signal(0);
  readonly revealed = signal(false);
  readonly verdicts = signal<Record<number, Verdict>>({});

  readonly progress = this.progressService.progress;
  readonly typing = this.progressService.typing;

  // --- typed answer ---
  readonly typed = signal('');
  readonly typedEl = viewChild<ElementRef<HTMLInputElement>>('typedEl');
  readonly match = computed(() => {
    const q = this.current();
    return this.revealed() && q && this.typed().trim() ? matchAnswer(q.answer, this.typed()) : null;
  });

  readonly current = computed(() => this.deck()[this.index()] ?? null);
  readonly correctCount = computed(() => Object.values(this.verdicts()).filter((v) => v === 'c').length);
  readonly wrongQuestions = computed(() => this.deck().filter((q) => this.verdicts()[q.id] === 'w'));
  readonly progressPct = computed(() => percent(this.index(), this.deck().length));
  readonly scorePct = computed(() => percent(this.correctCount(), this.deck().length));

  readonly poolSize = computed(() => {
    const pool = filterPool(this.all(), { topics: this.selectedTopics(), from: this.from(), to: this.to() });
    const p = this.progress();
    switch (this.mode()) {
      case 'smart':
        return Math.min(this.size(), smartCandidates(pool, p, Date.now()).length);
      case 'weak':
        return pool.filter((q) => p[q.id]?.last === 'w').length;
      case 'exam':
        return Math.min(pool.length, this.size());
      default:
        return pool.length;
    }
  });

  /** Reviews that are due right now (across all topics). */
  readonly dueCount = computed(() => {
    const p = this.progress();
    const now = Date.now();
    return this.all().filter((q) => isDue(p[q.id], now)).length;
  });

  /** Mastery per topic, based on the last answer given to each question. */
  readonly topicStats = computed(() => {
    const p = this.progress();
    return TOPICS.map((t) => {
      const qs = this.all().filter((q) => q.topic === t.key);
      const seen = qs.filter((q) => p[q.id]).length;
      const known = qs.filter((q) => (p[q.id]?.box ?? 0) >= MASTERED_BOX).length;
      return { ...t, total: qs.length, seen, known, pct: percent(known, qs.length) };
    });
  });
  readonly totalKnown = computed(() => this.topicStats().reduce((s, t) => s + t.known, 0));

  constructor() {
    // focus the answer field whenever it appears (new question, typing mode on)
    effect(() => this.typedEl()?.nativeElement.focus());

    this.questionService
      .getQuestions()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (qs) => {
          this.all.set(qs);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }

  // --- setup actions ---
  toggleTopic(t: Topic): void {
    this.selectedTopics.update((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));
  }

  setNumber(which: 'from' | 'to', raw: string): void {
    const n = raw.trim() === '' ? null : Math.max(1, Math.floor(Number(raw)));
    (which === 'from' ? this.from : this.to).set(n !== null && Number.isFinite(n) ? n : null);
  }

  setSize(raw: string): void {
    const n = Math.floor(Number(raw));
    this.size.set(Number.isFinite(n) && n > 0 ? n : 20);
  }

  setTyping(on: boolean): void {
    this.progressService.setTyping(on);
  }

  start(): void {
    const deck = buildDeck(
      this.all(),
      {
        mode: this.mode(),
        topics: this.selectedTopics(),
        from: this.from(),
        to: this.to(),
        size: this.size(),
      },
      this.progress(),
    );
    this.begin(deck);
  }

  retryWrong(): void {
    this.begin(this.wrongQuestions());
  }

  backToSetup(): void {
    this.screen.set('setup');
  }

  resetProgress(): void {
    this.progressService.reset();
  }

  // --- quiz actions ---
  reveal(): void {
    if (this.current()) this.revealed.set(true);
  }

  answer(verdict: Verdict): void {
    const q = this.current();
    if (!q || !this.revealed()) return;
    this.typed.set('');
    this.verdicts.update((v) => ({ ...v, [q.id]: verdict }));
    this.progressService.record(q.id, verdict);
    if (this.index() + 1 >= this.deck().length) {
      this.index.update((i) => i + 1);
      this.screen.set('result');
    } else {
      this.index.update((i) => i + 1);
      this.revealed.set(false);
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (this.screen() !== 'quiz' || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName) && e.key === ' ') return;
    if (!this.revealed()) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.reveal();
      }
    } else if (e.key === 'ArrowLeft' || e.key === '1') {
      this.answer('w');
    } else if (e.key === 'ArrowRight' || e.key === '2') {
      this.answer('c');
    }
  }

  private begin(deck: Question[]): void {
    if (deck.length === 0) return;
    this.deck.set(deck);
    this.index.set(0);
    this.verdicts.set({});
    this.revealed.set(false);
    this.typed.set('');
    this.screen.set('quiz');
  }
}
