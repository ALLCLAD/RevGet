import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GenerateQuizRequest, QuizItem, QuizAttemptItem, SubmitQuizAttemptRequest } from '../models/qcm.model';
import { AuthService } from '../auth/auth.service';

@Injectable({
  providedIn: 'root'
})
export class QuizService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly baseUrl = `${environment.apiUrl}/quizzes`;

  readonly quizzes = signal<QuizItem[]>([]);
  readonly currentQuiz = signal<QuizItem | null>(null);
  readonly userAttempts = signal<QuizAttemptItem[]>([]);
  readonly isGenerating = signal<boolean>(false);
  readonly isLoading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  /**
   * Génère un nouveau QCM via l'orchestrateur IA (Groq/Gemini) par lots
   */
  generateQuiz(request: GenerateQuizRequest): Observable<QuizItem> {
    this.isGenerating.set(true);
    this.error.set(null);

    return this.http.post<QuizItem>(`${this.baseUrl}/generate`, request).pipe(
      tap({
        next: (quiz) => {
          this.currentQuiz.set(quiz);
          this.quizzes.update((list) => [quiz, ...list]);
          this.isGenerating.set(false);
          // Rafraîchir immédiatement le quota journalier dans le signal de l'utilisateur
          this.authService.fetchCurrentUser().subscribe({ error: () => {} });
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Erreur lors de la génération du QCM par IA.');
          this.isGenerating.set(false);
        }
      })
    );
  }

  /**
   * Charge l'historique des QCM de l'utilisateur
   */
  loadUserQuizzes(): Observable<QuizItem[]> {
    this.isLoading.set(true);
    this.error.set(null);

    return this.http.get<QuizItem[]>(this.baseUrl).pipe(
      tap({
        next: (list) => {
          this.quizzes.set(list);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Erreur lors de la récupération des QCM.');
          this.isLoading.set(false);
        }
      })
    );
  }

  /**
   * Récupère un quiz spécifique par son UUID public
   */
  getQuizByPublicId(publicId: string): Observable<QuizItem> {
    this.isLoading.set(true);
    this.error.set(null);

    return this.http.get<QuizItem>(`${this.baseUrl}/${publicId}`).pipe(
      tap({
        next: (quiz) => {
          this.currentQuiz.set(quiz);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Impossible de trouver le quiz demandé.');
          this.isLoading.set(false);
        }
      })
    );
  }

  /**
   * Récupère le dernier quiz généré pour un document précis
   */
  getQuizByDocument(documentPublicId: string): Observable<QuizItem> {
    this.isLoading.set(true);
    this.error.set(null);

    return this.http.get<QuizItem>(`${this.baseUrl}/by-document/${documentPublicId}`).pipe(
      tap({
        next: (quiz) => {
          this.currentQuiz.set(quiz);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Aucun quiz trouvé pour ce document.');
          this.isLoading.set(false);
        }
      })
    );
  }

  /**
   * Enregistre le résultat d'une session de révision et crédite l'XP de l'utilisateur
   */
  submitAttempt(quizPublicId: string, request: SubmitQuizAttemptRequest): Observable<QuizAttemptItem> {
    return this.http.post<QuizAttemptItem>(`${this.baseUrl}/${quizPublicId}/attempts`, request).pipe(
      tap({
        next: (attempt) => {
          this.userAttempts.update((list) => [attempt, ...list]);
        }
      })
    );
  }

  /**
   * Récupère l'historique des tentatives de l'utilisateur connecté
   */
  loadUserAttempts(): Observable<QuizAttemptItem[]> {
    return this.http.get<QuizAttemptItem[]>(`${this.baseUrl}/attempts/me`).pipe(
      tap({
        next: (attempts) => {
          this.userAttempts.set(attempts);
        }
      })
    );
  }
}
