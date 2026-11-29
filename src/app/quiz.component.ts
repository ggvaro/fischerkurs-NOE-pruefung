import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { QuestionService } from './question.service';
import { ProgressService } from './progress.service';
import { Mode, Question, TOPICS, Topic, Verdict, buildDeck, filterPool, percent, topicLabel } from './quiz.logic';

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
    { key: 'learn', label: 'Lernen', hint: 'Alle Fragen der Auswahl, gemischt' },
    { key: 'weak', label: 'Fehler wiederholen', hint: 'Nur Fragen, die zuletzt falsch waren' },
    { key: 'exam', label: 'Probeprüfung', hint: 'Zufällige Auswahl, am Ende Auswertung' },
  ];

  // --- data ---
  readonly all = signal<Question[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  // --- setup form ---
  readonly mode = signal<Mode>('learn');
  readonly selectedTopics = signal<Topic[]>(TOPICS.map((t) => t.key));
  readonly from = signal<number | null>(null);
  readonly to = signal<number | null>(null);
  readonly examSize = signal(20);

  // --- session ---
  readonly screen = signal<Screen>('setup');
  readonly deck = signal<Question[]>([]);
  readonly index = signal(0);
  readonly revealed = signal(false);
  readonly verdicts = signal<Record<number, Verdict>>({});

  readonly progress = this.progressService.progress;

  readonly current = computed(() => this.deck()[this.index()] ?? null);
  readonly correctCount = computed(() => Object.values(this.verdicts()).filter((v) => v === 'c').length);
  readonly wrongQuestions = computed(() => this.deck().filter((q) => this.verdicts()[q.id] === 'w'));
  readonly progressPct = computed(() => percent(this.index(), this.deck().length));
  readonly scorePct = computed(() => percent(this.correctCount(), this.deck().length));

  readonly poolSize = computed(() => {
    const pool = filterPool(this.all(), { topics: this.selectedTopics(), from: this.from(), to: this.to() });
    const p = this.progress();
    if (this.mode() === 'weak') return pool.filter((q) => p[q.id]?.last === 'w').length;
    if (this.mode() === 'exam') return Math.min(pool.length, this.examSize());
    return pool.length;
  });

  /** Mastery per topic, based on the last answer given to each question. */
  readonly topicStats = computed(() => {
    const p = this.progress();
    return TOPICS.map((t) => {
      const qs = this.all().filter((q) => q.topic === t.key);
      const seen = qs.filter((q) => p[q.id]).length;
      const known = qs.filter((q) => p[q.id]?.last === 'c').length;
      return { ...t, total: qs.length, seen, known, pct: percent(known, qs.length) };
    });
  });
  readonly totalKnown = computed(() => this.topicStats().reduce((s, t) => s + t.known, 0));

  constructor() {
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

  setExamSize(raw: string): void {
    const n = Math.floor(Number(raw));
    this.examSize.set(Number.isFinite(n) && n > 0 ? n : 20);
  }

  start(): void {
    const deck = buildDeck(
      this.all(),
      {
        mode: this.mode(),
        topics: this.selectedTopics(),
        from: this.from(),
        to: this.to(),
        examSize: this.examSize(),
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
    this.screen.set('quiz');
  }
}
