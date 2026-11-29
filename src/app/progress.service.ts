import { Injectable, signal } from '@angular/core';
import { ProgressMap, QuestionProgress, Verdict, nextState, normalizeProgress } from './quiz.logic';

const KEY = 'fischerkurs.progress.v1';
const TYPING_KEY = 'fischerkurs.typing';

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly state = signal<ProgressMap>(this.load());
  readonly progress = this.state.asReadonly();

  private readonly typingState = signal(this.read(TYPING_KEY) === '1');
  /** "Type your answer before revealing it" preference. */
  readonly typing = this.typingState.asReadonly();

  record(id: number, verdict: Verdict, now = Date.now()): void {
    this.state.update((p) => ({ ...p, [id]: nextState(p[id], verdict, now) }));
    this.write(KEY, JSON.stringify(this.state()));
  }

  reset(): void {
    this.state.set({});
    this.write(KEY, '{}');
  }

  setTyping(on: boolean): void {
    this.typingState.set(on);
    this.write(TYPING_KEY, on ? '1' : '0');
  }

  private load(): ProgressMap {
    try {
      const raw = JSON.parse(this.read(KEY) ?? '{}') as Record<string, QuestionProgress>;
      return Object.fromEntries(Object.entries(raw).map(([id, p]) => [id, normalizeProgress(p)]));
    } catch {
      return {};
    }
  }

  private read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage unavailable (private mode / quota) – progress just isn't persisted */
    }
  }
}
