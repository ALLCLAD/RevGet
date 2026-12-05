import { Component, inject, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { QuizService } from '../../../core/services/quiz.service';
import { cleanDocumentTitle, QuizAttemptItem } from '../../../core/models/qcm.model';

export interface RecentSession {
  id: string;
  title: string;
  mode: 'sprint' | 'exam' | 'course';
  date: string;
  score: number;
  totalQuestions: number;
}

@Component({
  selector: 'app-recent-sessions',
  standalone: true,
  imports: [CommonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recent-sessions.component.html',
  styleUrl: './recent-sessions.component.scss'
})
export class RecentSessionsComponent {
  private readonly quizService = inject(QuizService);

  // Zéro fausse donnée inventée : provient strictement des vraies sessions enregistrées
  readonly sessions = computed<RecentSession[]>(() => {
    const attempts = this.quizService.userAttempts();
    return (attempts || []).map((a: QuizAttemptItem) => {
      let formattedDate = 'Récemment';
      if (a.completedAt) {
        try {
          const d = new Date(a.completedAt);
          formattedDate = new Intl.DateTimeFormat('fr-FR', {
            day: 'numeric',
            month: 'short'
          }).format(d);
        } catch {}
      }

      return {
        id: a.publicId,
        title: cleanDocumentTitle(a.quizTitle),
        mode: 'course',
        date: formattedDate,
        score: Math.round(a.accuracyPercentage || 0),
        totalQuestions: a.totalQuestions || 0
      };
    });
  });
}
