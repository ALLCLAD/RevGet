import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { QuizService } from '../../core/services/quiz.service';
import { AuthService } from '../../core/auth/auth.service';
import { QuizItem, QuestionItem, ChoiceItem } from '../../core/models/qcm.model';

@Component({
  selector: 'app-qcm-player',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './qcm-player.component.html',
  styleUrls: ['./qcm-player.component.scss']
})
export class QcmPlayerComponent implements OnInit, OnDestroy {
  readonly Math = Math;
  readonly quizService = inject(QuizService);
  readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // État de la séance d'examen
  readonly currentQuiz = signal<QuizItem | null>(null);
  readonly currentQuestionIndex = signal<number>(0);
  readonly isQuizFinished = signal<boolean>(false);
  readonly isSavingAttempt = signal<boolean>(false);

  // Choix sélectionnés par question (clé : questionPublicId -> choix de l'étudiant)
  readonly selectedChoices = signal<Map<string, ChoiceItem>>(new Map());

  // Modals de validation, abandon / sortie anticipée & Mode Focus
  readonly showConfirmModal = signal<boolean>(false);
  readonly showExitModal = signal<boolean>(false);
  readonly isMobileDrawerOpen = signal<boolean>(false);
  readonly isFocusMode = signal<boolean>(false);

  // Filtre pour la revue détaillée post-examen
  readonly reviewFilter = signal<'all' | 'wrong' | 'correct'>('all');

  // Chronomètre global de séance
  readonly isUntimed = signal<boolean>(false);
  readonly remainingSeconds = signal<number>(0);
  readonly initialTotalSeconds = signal<number>(0);
  readonly elapsedSeconds = signal<number>(0);
  readonly timerStyle = signal<'precision' | 'digital' | 'ring'>('precision');
  private timerInterval: ReturnType<typeof setInterval> | null = null;

  // Rotation de la trotteuse horlogère (0 à 360 deg)
  readonly secondHandRotation = computed<number>(() => {
    const secs = this.isUntimed() ? this.elapsedSeconds() : this.remainingSeconds();
    return (secs % 60) * 6;
  });

  // Calculs dérivés pour la question courante
  readonly currentQuestion = computed<QuestionItem | null>(() => {
    const q = this.currentQuiz();
    if (!q || !q.questions || q.questions.length === 0) return null;
    return q.questions[this.currentQuestionIndex()] || null;
  });

  readonly totalQuestions = computed<number>(() => {
    return this.currentQuiz()?.questions?.length || 0;
  });

  readonly currentChoice = computed<ChoiceItem | null>(() => {
    const q = this.currentQuestion();
    if (!q) return null;
    return this.selectedChoices().get(q.publicId) || null;
  });

  readonly totalAnsweredCount = computed<number>(() => {
    return this.selectedChoices().size;
  });

  // Calculs de performance (Score, Note /20, XP, Mention)
  readonly correctAnswersCount = computed<number>(() => {
    let count = 0;
    const qList = this.currentQuiz()?.questions || [];
    const choices = this.selectedChoices();
    for (const q of qList) {
      const selected = choices.get(q.publicId);
      if (selected && selected.isCorrect) {
        count++;
      }
    }
    return count;
  });

  readonly wrongAnswersCount = computed<number>(() => {
    return this.totalQuestions() - this.correctAnswersCount();
  });

  readonly accuracyPercentage = computed<number>(() => {
    const total = this.totalQuestions();
    if (total === 0) return 0;
    return Math.round((this.correctAnswersCount() / total) * 100);
  });

  readonly noteSur20 = computed<number>(() => {
    const total = this.totalQuestions();
    if (total === 0) return 0;
    const note = (this.correctAnswersCount() / total) * 20;
    return Math.round(note * 10) / 10;
  });

  readonly calculatedScore = computed<number>(() => {
    return this.correctAnswersCount() * 10;
  });

  readonly totalXp = computed<number>(() => {
    const base = this.correctAnswersCount() * 50;
    const bonus = this.accuracyPercentage() >= 80 ? 100 : (this.accuracyPercentage() >= 60 ? 50 : 0);
    return base + bonus;
  });

  readonly mention = computed<string>(() => {
    const note = this.noteSur20();
    if (note >= 16) return 'Mention Très Bien';
    if (note >= 14) return 'Mention Bien';
    if (note >= 12) return 'Mention Assez Bien';
    if (note >= 10) return 'Validé';
    return 'À approfondir';
  });

  readonly formattedTimer = computed<string>(() => {
    const secs = this.isUntimed() ? this.elapsedSeconds() : this.remainingSeconds();
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = secs % 60;

    const pad = (n: number) => n.toString().padStart(2, '0');
    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  });

  readonly formattedElapsedTime = computed<string>(() => {
    const secs = this.elapsedSeconds();
    const minutes = Math.floor(secs / 60);
    const seconds = secs % 60;
    if (minutes > 0) {
      return `${minutes} min ${seconds} s`;
    }
    return `${seconds} s`;
  });

  readonly timerPercentage = computed<number>(() => {
    if (this.isUntimed() || this.initialTotalSeconds() <= 0) return 100;
    return Math.round((this.remainingSeconds() / this.initialTotalSeconds()) * 100);
  });

  // Liste des questions filtrées pour la revue détaillée
  readonly reviewQuestions = computed<QuestionItem[]>(() => {
    const quiz = this.currentQuiz();
    if (!quiz || !quiz.questions) return [];
    const filter = this.reviewFilter();
    const choices = this.selectedChoices();

    if (filter === 'all') return quiz.questions;
    return quiz.questions.filter((q) => {
      const userChoice = choices.get(q.publicId);
      const isCorrect = userChoice?.isCorrect === true;
      return filter === 'correct' ? isCorrect : !isCorrect;
    });
  });

  ngOnInit(): void {
    const quizId = this.route.snapshot.paramMap.get('id');

    if (quizId) {
      this.quizService.getQuizByPublicId(quizId).subscribe({
        next: (quiz) => {
          this.initQuiz(quiz);
        },
        error: () => {
          this.fallbackToActiveQuiz();
        }
      });
    } else {
      this.fallbackToActiveQuiz();
    }
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  private fallbackToActiveQuiz(): void {
    const existing = this.quizService.currentQuiz();
    if (existing && existing.questions && existing.questions.length > 0) {
      this.initQuiz(existing);
    } else {
      this.createDemoQuiz();
    }
  }

  private createDemoQuiz(): void {
    const demoQuiz: QuizItem = {
      publicId: 'demo-revision',
      title: 'Session d\'Entraînement — Notions Clés RAG & IA',
      description: 'Session de démonstration personnalisée.',
      subject: 'Architecture & Systèmes',
      difficulty: 'MOYEN',
      mode: 'CHALLENGE_TEMPS',
      sourceType: 'COURSE_MATERIAL',
      sessionDurationMinutes: 20,
      questionsCount: 3,
      createdAt: new Date().toISOString(),
      questions: [
        {
          publicId: 'q-1',
          prompt: 'Quel est le rôle principal d\'un mécanisme de cache dans une architecture logicielle moderne ?',
          explanation: 'Le cache réduit le temps de latence en conservant en mémoire vive les requêtes ou données fréquemment accédées.',
          orderIndex: 1,
          choices: [
            { publicId: 'c1', content: 'Réduire le temps de latence d\'accès aux données récurrentes', isCorrect: true, orderIndex: 1 },
            { publicId: 'c2', content: 'Garantir la persistance physique en cas de panne matérielle', isCorrect: false, orderIndex: 2 },
            { publicId: 'c3', content: 'Chiffrer les communications réseau de bout en bout', isCorrect: false, orderIndex: 3 },
            { publicId: 'c4', content: 'Remplacer l\'indexation de la base de données relationnelle', isCorrect: false, orderIndex: 4 }
          ]
        },
        {
          publicId: 'q-2',
          prompt: 'Dans le cadre du RAG (Retrieval-Augmented Generation), quelle est l\'étape préalable à la génération par LLM ?',
          explanation: 'Le RAG extrait d\'abord les fragments documentaires pertinents via recherche vectorielle pour enrichir le contexte du prompt.',
          orderIndex: 2,
          choices: [
            { publicId: 'c5', content: 'La réécriture complète du modèle de fondation', isCorrect: false, orderIndex: 1 },
            { publicId: 'c6', content: 'La recherche et injection des fragments sémantiques pertinents', isCorrect: true, orderIndex: 2 },
            { publicId: 'c7', content: 'La compilation binaire des instructions système', isCorrect: false, orderIndex: 3 },
            { publicId: 'c8', content: 'L\'exécution d\'un banc d\'essai de charge HTTP', isCorrect: false, orderIndex: 4 }
          ]
        },
        {
          publicId: 'q-3',
          prompt: 'Quelle est la complexité temporelle moyenne d\'une recherche dans une table de hachage bien équilibrée ?',
          explanation: 'En moyenne, l\'accès par clé dans une table de hachage sans collisions sévères s\'effectue en temps constant O(1).',
          orderIndex: 3,
          choices: [
            { publicId: 'c9', content: 'O(log n)', isCorrect: false, orderIndex: 1 },
            { publicId: 'c10', content: 'O(n²)', isCorrect: false, orderIndex: 2 },
            { publicId: 'c11', content: 'O(1)', isCorrect: true, orderIndex: 3 },
            { publicId: 'c12', content: 'O(n log n)', isCorrect: false, orderIndex: 4 }
          ]
        }
      ]
    };
    this.initQuiz(demoQuiz);
  }

  cycleTimerStyle(): void {
    const s = this.timerStyle();
    if (s === 'precision') {
      this.timerStyle.set('digital');
    } else if (s === 'digital') {
      this.timerStyle.set('ring');
    } else {
      this.timerStyle.set('precision');
    }
  }

  toggleFocusMode(): void {
    this.isFocusMode.update((f) => !f);
  }

  initQuiz(quiz: QuizItem): void {
    this.currentQuiz.set(quiz);
    this.currentQuestionIndex.set(0);
    this.selectedChoices.set(new Map());
    this.isQuizFinished.set(false);
    this.showConfirmModal.set(false);
    this.showExitModal.set(false);
    this.isMobileDrawerOpen.set(false);
    this.elapsedSeconds.set(0);

    // Style de minuteur depuis l'URL ou par défaut
    const queryStyle = this.route.snapshot.queryParamMap.get('style') as 'precision' | 'digital' | 'ring' | null;
    if (queryStyle) {
      this.timerStyle.set(queryStyle);
    }

    // Initialisation du chrono global avec support prioritaire des queryParams
    const queryDuration = this.route.snapshot.queryParamMap.get('duration');
    const queryUntimed = this.route.snapshot.queryParamMap.get('untimed');

    if (queryUntimed === 'true' || queryDuration === '0') {
      this.isUntimed.set(true);
      this.initialTotalSeconds.set(0);
      this.remainingSeconds.set(0);
    } else if (queryDuration && parseInt(queryDuration, 10) > 0) {
      const mins = parseInt(queryDuration, 10);
      this.isUntimed.set(false);
      const totalSecs = mins * 60;
      this.initialTotalSeconds.set(totalSecs);
      this.remainingSeconds.set(totalSecs);
    } else {
      const durationMin = quiz.sessionDurationMinutes;
      if (durationMin && durationMin > 0 && quiz.mode !== 'RYTHME_LIBRE') {
        this.isUntimed.set(false);
        const totalSecs = durationMin * 60;
        this.initialTotalSeconds.set(totalSecs);
        this.remainingSeconds.set(totalSecs);
      } else {
        this.isUntimed.set(true);
        this.initialTotalSeconds.set(0);
        this.remainingSeconds.set(0);
      }
    }

    this.startGlobalTimer();
  }

  private startGlobalTimer(): void {
    this.stopTimer();

    this.timerInterval = setInterval(() => {
      this.elapsedSeconds.update((s) => s + 1);

      if (!this.isUntimed()) {
        const remaining = this.remainingSeconds() - 1;
        if (remaining <= 0) {
          this.remainingSeconds.set(0);
          this.stopTimer();
          // Fin du chrono : ouverture immédiate de la modal de validation
          this.showConfirmModal.set(true);
        } else {
          this.remainingSeconds.set(remaining);
        }
      }
    }, 1000);
  }

  stopTimer(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  // Sélection discrète et neutre d'une réponse (zéro spoiler, zéro validation anticipée)
  selectChoice(choice: ChoiceItem): void {
    const q = this.currentQuestion();
    if (!q || this.isQuizFinished()) return;

    this.selectedChoices.update((map) => {
      const updated = new Map(map);
      updated.set(q.publicId, choice);
      return updated;
    });
  }

  jumpToQuestion(index: number): void {
    if (index >= 0 && index < this.totalQuestions()) {
      this.currentQuestionIndex.set(index);
      this.isMobileDrawerOpen.set(false);
    }
  }

  prevQuestion(): void {
    if (this.currentQuestionIndex() > 0) {
      this.currentQuestionIndex.update((i) => i - 1);
    }
  }

  nextQuestion(): void {
    if (this.currentQuestionIndex() + 1 < this.totalQuestions()) {
      this.currentQuestionIndex.update((i) => i + 1);
    } else {
      // Fin de questionnaire : ouvrir la modal de confirmation
      this.requestFinishSession();
    }
  }

  requestFinishSession(): void {
    this.showConfirmModal.set(true);
  }

  cancelFinishSession(): void {
    this.showConfirmModal.set(false);
  }

  confirmFinishSession(): void {
    this.showConfirmModal.set(false);
    this.finishSession();
  }

  // Modal d'abandon / sortie anticipée (3 options distinctes)
  openExitModal(): void {
    this.showExitModal.set(true);
  }

  closeExitModal(): void {
    this.showExitModal.set(false);
  }

  resumeSession(): void {
    this.closeExitModal();
  }

  confirmExitAndSave(): void {
    this.showExitModal.set(false);
    this.finishSession();
  }

  abandonWithoutSaving(): void {
    this.showExitModal.set(false);
    this.stopTimer();
    this.router.navigate(['/courses']);
  }

  // Contrôles du volet mobile rétractable (Drawer / Bottom Sheet)
  toggleMobileDrawer(): void {
    this.isMobileDrawerOpen.update((v) => !v);
  }

  openMobileDrawer(): void {
    this.isMobileDrawerOpen.set(true);
  }

  closeMobileDrawer(): void {
    this.isMobileDrawerOpen.set(false);
  }

  finishSession(): void {
    this.stopTimer();
    this.isQuizFinished.set(true);

    const quiz = this.currentQuiz();
    if (!quiz || quiz.publicId === 'demo-revision') return;

    // Enregistrement de la tentative dans la base de données
    this.isSavingAttempt.set(true);
    this.quizService
      .submitAttempt(quiz.publicId, {
        score: this.calculatedScore(),
        totalQuestions: this.totalQuestions(),
        correctAnswersCount: this.correctAnswersCount(),
        accuracyPercentage: this.accuracyPercentage(),
        durationSeconds: this.elapsedSeconds(),
        xpEarned: this.totalXp()
      })
      .subscribe({
        next: (attempt) => {
          this.isSavingAttempt.set(false);
          // Mettre à jour l'XP de l'utilisateur connecté dans le state global
          this.authService.currentUser.update((u) => {
            if (!u) return null;
            const updatedXp = u.xpTotal + attempt.xpEarned;
            return {
              ...u,
              xpTotal: updatedXp,
              currentLevel: Math.floor(updatedXp / 500) + 1
            };
          });
        },
        error: () => {
          this.isSavingAttempt.set(false);
        }
      });
  }

  restartSession(): void {
    const q = this.currentQuiz();
    if (q) {
      this.initQuiz(q);
    }
  }

  // Utilitaires d'inspection pour la Revue Détaillée post-examen
  getUserSelectedChoice(questionId: string): ChoiceItem | null {
    return this.selectedChoices().get(questionId) || null;
  }

  isQuestionAnsweredCorrectly(question: QuestionItem): boolean {
    const userChoice = this.selectedChoices().get(question.publicId);
    return userChoice?.isCorrect === true;
  }
}
