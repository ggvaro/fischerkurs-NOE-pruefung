import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Question } from './quiz.logic';

@Injectable({ providedIn: 'root' })
export class QuestionService {
  private readonly http = inject(HttpClient);

  getQuestions(): Observable<Question[]> {
    // relative URL so the app also works when hosted below a sub-path (e.g. GitHub Pages)
    return this.http.get<Question[]>('assets/questions.json');
  }
}
