import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { QuizService } from '../../../../core/services/quiz.service';
import { QuizItem, cleanDocumentTitle } from '../../../../core/models/qcm.model';

@Component({
  selector: 'app-quiz-preview',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './quiz-preview.component.html',
  styleUrls: ['./quiz-preview.component.scss']
})
export class QuizPreviewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly quizService = inject(QuizService);

  getCleanTitle(title?: string): string {
    return cleanDocumentTitle(title);
  }

  readonly quiz = signal<QuizItem | null>(null);
  readonly isLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  // Modal de lancement d'entraînement
  readonly isLaunchModalOpen = signal<boolean>(false);
  readonly sessionDurationMinutes = signal<number>(30); // 10 à 180 min par pas de 5
  readonly isUntimed = signal<boolean>(false);
  readonly timerStyle = signal<'precision' | 'digital' | 'ring'>('precision');

  // Compte à rebours immersif de lancement (3, 2, 1)
  readonly isStarting = signal<boolean>(false);
  readonly countdownValue = signal<number>(3);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/courses']);
      return;
    }

    // Tente d'abord de récupérer le quiz par documentPublicId, sinon par son propre ID
    this.quizService.getQuizByDocument(id).subscribe({
      next: (quiz) => {
        this.quiz.set(quiz);
        this.isLoading.set(false);
      },
      error: () => {
        this.quizService.getQuizByPublicId(id).subscribe({
          next: (quiz) => {
            this.quiz.set(quiz);
            this.isLoading.set(false);
          },
          error: (err) => {
            this.errorMessage.set(err?.error?.message || 'Impossible de charger les QCMs générés.');
            this.isLoading.set(false);
          }
        });
      }
    });
  }

  openLaunchModal(): void {
    this.isLaunchModalOpen.set(true);
  }

  closeLaunchModal(): void {
    if (this.isStarting()) return;
    this.isLaunchModalOpen.set(false);
  }

  setDurationMinutes(minutes: number): void {
    const rounded = Math.round(minutes / 5) * 5;
    const clamped = Math.max(10, Math.min(rounded, 180));
    this.sessionDurationMinutes.set(clamped);
    this.isUntimed.set(false);
  }

  setUntimed(untimed: boolean): void {
    this.isUntimed.set(untimed);
  }

  setTimerStyle(style: 'precision' | 'digital' | 'ring'): void {
    this.timerStyle.set(style);
  }

  saveForLater(): void {
    this.router.navigate(['/courses'], {
      queryParams: { saved: 'true' }
    });
  }

  startQuizNow(): void {
    const current = this.quiz();
    if (!current) return;

    this.isStarting.set(true);
    this.countdownValue.set(3);

    const timer = setInterval(() => {
      const next = this.countdownValue() - 1;
      if (next > 0) {
        this.countdownValue.set(next);
      } else {
        clearInterval(timer);
        this.router.navigate([`/sprint/${current.publicId}`], {
          queryParams: {
            duration: this.isUntimed() ? 0 : this.sessionDurationMinutes(),
            untimed: this.isUntimed(),
            style: this.timerStyle()
          }
        });
      }
    }, 800);
  }
}
