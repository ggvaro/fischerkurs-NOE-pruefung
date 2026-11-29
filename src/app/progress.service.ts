import { Injectable, signal } from '@angular/core';
import { ProgressMap, Verdict } from './quiz.logic';

const KEY = 'fischerkurs.progress.v1';

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly state = signal<ProgressMap>(this.load());
  readonly progress = this.state.asReadonly();

  record(id: number, verdict: Verdict): void {
    this.state.update((p) => {
      const old = p[id] ?? { c: 0, w: 0, last: verdict };
      return {
        ...p,
        [id]: { c: old.c + (verdict === 'c' ? 1 : 0), w: old.w + (verdict === 'w' ? 1 : 0), last: verdict },
      };
    });
    this.save();
  }

  reset(): void {
    this.state.set({});
    this.save();
  }

  private load(): ProgressMap {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as ProgressMap) : {};
    } catch {
      return {};
    }
  }

  private save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state()));
    } catch {
      /* storage unavailable (private mode / quota) – progress just isn't persisted */
    }
  }
}
