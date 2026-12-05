import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { QcmPlayerComponent } from './qcm-player.component';
import { QuizService } from '../../core/services/quiz.service';
import { AuthService } from '../../core/auth/auth.service';
import { QuizItem, ChoiceItem } from '../../core/models/qcm.model';

describe('QcmPlayerComponent (Milestone 2 - Two-Column Layout & Sticky Right Panel)', () => {
  let component: QcmPlayerComponent;
  let fixture: ComponentFixture<QcmPlayerComponent>;

  const mockCustomQuiz: QuizItem = {
    publicId: 'quiz-med-1',
    title: 'Examen de Neurologie & Anatomie',
    description: 'Épreuve officielle de synthèse clinique.',
    subject: 'Médecine',
    difficulty: 'DIFFICILE',
    mode: 'CHALLENGE_TEMPS',
    sourceType: 'COURSE_MATERIAL',
    sessionDurationMinutes: 15,
    questionsCount: 3,
    createdAt: new Date().toISOString(),
    questions: [
      {
        publicId: 'q-med-1',
        prompt: 'Quel nerf innerve le muscle deltoïde ?',
        explanation: 'Le nerf axillaire (circonflexe) innerve le muscle deltoïde.',
        orderIndex: 1,
        choices: [
          { publicId: 'c1', content: 'Nerf axillaire', isCorrect: true, orderIndex: 1 },
          { publicId: 'c2', content: 'Nerf radial', isCorrect: false, orderIndex: 2 },
          { publicId: 'c3', content: 'Nerf médian', isCorrect: false, orderIndex: 3 }
        ]
      },
      {
        publicId: 'q-med-2',
        prompt: 'Quelle cellule produit la myéline dans le système nerveux central ?',
        explanation: 'L\'oligodendrocyte assure la myélinisation dans le SNC.',
        orderIndex: 2,
        choices: [
          { publicId: 'c4', content: 'Oligodendrocyte', isCorrect: true, orderIndex: 1 },
          { publicId: 'c5', content: 'Cellule de Schwann', isCorrect: false, orderIndex: 2 },
          { publicId: 'c6', content: 'Microglie', isCorrect: false, orderIndex: 3 }
        ]
      },
      {
        publicId: 'q-med-3',
        prompt: 'Quel neurotransmetteur principal agit au niveau de la plaque motrice neuromusculaire ?',
        explanation: 'L\'acétylcholine est le neurotransmetteur excitateur de la jonction neuromusculaire.',
        orderIndex: 3,
        choices: [
          { publicId: 'c7', content: 'Acétylcholine', isCorrect: true, orderIndex: 1 },
          { publicId: 'c8', content: 'GABA', isCorrect: false, orderIndex: 2 },
          { publicId: 'c9', content: 'Dopamine', isCorrect: false, orderIndex: 3 }
        ]
      }
    ]
  };

  let mockQuizService: {
    currentQuiz: ReturnType<typeof signal<QuizItem | null>>;
    getQuizByPublicId: ReturnType<typeof vi.fn>;
    submitAttempt: ReturnType<typeof vi.fn>;
  };

  let mockAuthService: {
    currentUser: ReturnType<typeof signal<any>>;
  };

  let mockRouter: {
    navigate: ReturnType<typeof vi.fn>;
  };

  let mockActivatedRoute: {
    snapshot: {
      paramMap: { get: ReturnType<typeof vi.fn> };
      queryParamMap: { get: ReturnType<typeof vi.fn> };
    };
  };

  beforeEach(async () => {
    mockQuizService = {
      currentQuiz: signal<QuizItem | null>(null),
      getQuizByPublicId: vi.fn().mockReturnValue(of(mockCustomQuiz)),
      submitAttempt: vi.fn().mockReturnValue(
        of({
          publicId: 'attempt-789',
          score: 20,
          totalQuestions: 3,
          correctAnswersCount: 2,
          accuracyPercentage: 67,
          durationSeconds: 120,
          xpEarned: 150
        })
      )
    };

    mockAuthService = {
      currentUser: signal({
        publicId: 'usr-1',
        email: 'student@revget.com',
        fullName: 'Lucas Bernard',
        xpTotal: 300,
        currentLevel: 1
      })
    };

    mockRouter = {
      navigate: vi.fn()
    };

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: vi.fn().mockImplementation((key: string) => (key === 'id' ? null : null))
        },
        queryParamMap: {
          get: vi.fn().mockImplementation((key: string) => {
            if (key === 'style') return null;
            if (key === 'duration') return null;
            if (key === 'untimed') return null;
            return null;
          })
        }
      }
    };

    await TestBed.configureTestingModule({
      imports: [QcmPlayerComponent],
      providers: [
        provideRouter([]),
        { provide: QuizService, useValue: mockQuizService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(QcmPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    component.stopTimer();
    fixture.destroy();
  });

  // =========================================================================
  // 1. Initialisation du composant & Démarrage de séance
  // =========================================================================
  it('should initialize component with demo quiz when no route id is present', () => {
    expect(component).toBeTruthy();
    expect(component.currentQuiz()).toBeTruthy();
    expect(component.currentQuiz()?.publicId).toBe('demo-revision');
    expect(component.totalQuestions()).toBe(3);
    expect(component.currentQuestionIndex()).toBe(0);
    expect(component.isQuizFinished()).toBe(false);
    expect(component.showExitModal()).toBe(false);
    expect(component.isMobileDrawerOpen()).toBe(false);
    expect(component.showConfirmModal()).toBe(false);
  });

  it('should load quiz from quizService when route param id is provided', () => {
    mockActivatedRoute.snapshot.paramMap.get.mockImplementation((k: string) => (k === 'id' ? 'quiz-med-1' : null));
    component.ngOnInit();
    fixture.detectChanges();

    expect(mockQuizService.getQuizByPublicId).toHaveBeenCalledWith('quiz-med-1');
    expect(component.currentQuiz()?.publicId).toBe('quiz-med-1');
    expect(component.totalQuestions()).toBe(3);
  });

  // =========================================================================
  // 2. Gestion du Chronomètre & Bascule des 3 skins
  // =========================================================================
  it('should cycle through the 3 timer skins: precision -> digital -> ring -> precision', () => {
    component.timerStyle.set('precision');

    component.cycleTimerStyle();
    expect(component.timerStyle()).toBe('digital');

    component.cycleTimerStyle();
    expect(component.timerStyle()).toBe('ring');

    component.cycleTimerStyle();
    expect(component.timerStyle()).toBe('precision');
  });

  it('should format remaining timer correctly for MM:SS and HH:MM:SS', () => {
    component.isUntimed.set(false);
    component.remainingSeconds.set(125);
    expect(component.formattedTimer()).toBe('02:05');

    component.remainingSeconds.set(3665); // 1h 1m 5s
    expect(component.formattedTimer()).toBe('01:01:05');
  });

  it('should calculate timerPercentage and secondHandRotation', () => {
    component.isUntimed.set(false);
    component.initialTotalSeconds.set(100);
    component.remainingSeconds.set(75);

    expect(component.timerPercentage()).toBe(75);
    // 75 % 60 = 15s * 6 = 90 deg
    expect(component.secondHandRotation()).toBe(90);

    component.isUntimed.set(true);
    expect(component.timerPercentage()).toBe(100);
  });

  // =========================================================================
  // 3. Sélection des Choix & Calculs Dérivés
  // =========================================================================
  it('should select choices, update answered count, and ignore selection when quiz is finished', () => {
    component.initQuiz(mockCustomQuiz);

    expect(component.totalAnsweredCount()).toBe(0);

    const q1 = mockCustomQuiz.questions[0];
    const choice1 = q1.choices[0]; // Nerf axillaire (isCorrect: true)
    component.selectChoice(choice1);

    expect(component.totalAnsweredCount()).toBe(1);
    expect(component.selectedChoices().get(q1.publicId)).toBe(choice1);

    // Changer le choix sur la question 1
    const choice2 = q1.choices[1];
    component.selectChoice(choice2);
    expect(component.totalAnsweredCount()).toBe(1);
    expect(component.selectedChoices().get(q1.publicId)).toBe(choice2);

    // Verrouillage une fois le quiz terminé
    component.isQuizFinished.set(true);
    const choice3 = q1.choices[2];
    component.selectChoice(choice3);
    // Le choix ne doit pas avoir changé
    expect(component.selectedChoices().get(q1.publicId)).toBe(choice2);
  });

  // =========================================================================
  // 4. Navigation Directe par Pastilles (1..N) & Précédente / Suivante
  // =========================================================================
  it('should navigate directly to any question via jumpToQuestion and close mobile drawer', () => {
    component.initQuiz(mockCustomQuiz);
    component.isMobileDrawerOpen.set(true);

    component.jumpToQuestion(2);
    expect(component.currentQuestionIndex()).toBe(2);
    expect(component.isMobileDrawerOpen()).toBe(false);

    // Navigation hors limites ignorée
    component.jumpToQuestion(-1);
    expect(component.currentQuestionIndex()).toBe(2);

    component.jumpToQuestion(10);
    expect(component.currentQuestionIndex()).toBe(2);
  });

  it('should step through questions with prevQuestion and nextQuestion', () => {
    component.initQuiz(mockCustomQuiz);

    expect(component.currentQuestionIndex()).toBe(0);
    component.prevQuestion();
    expect(component.currentQuestionIndex()).toBe(0); // Cannot go below 0

    component.nextQuestion();
    expect(component.currentQuestionIndex()).toBe(1);

    component.nextQuestion();
    expect(component.currentQuestionIndex()).toBe(2);

    // On last question, nextQuestion triggers confirm submission modal
    component.nextQuestion();
    expect(component.showConfirmModal()).toBe(true);
  });

  // =========================================================================
  // 5. Modal d'Abandon / Sortie Anticipée (3 Options Distinctes)
  // =========================================================================
  it('should open and close the early exit modal', () => {
    expect(component.showExitModal()).toBe(false);

    component.openExitModal();
    expect(component.showExitModal()).toBe(true);

    component.closeExitModal();
    expect(component.showExitModal()).toBe(false);

    component.openExitModal();
    expect(component.showExitModal()).toBe(true);
    component.resumeSession();
    expect(component.showExitModal()).toBe(false);
  });

  it('Option 1: confirmExitAndSave should stop timer, mark quiz finished, and submit attempt', () => {
    component.initQuiz(mockCustomQuiz);
    component.openExitModal();

    // Répondre à la 1ère question
    component.selectChoice(mockCustomQuiz.questions[0].choices[0]);

    component.confirmExitAndSave();

    expect(component.showExitModal()).toBe(false);
    expect(component.isQuizFinished()).toBe(true);
    expect(mockQuizService.submitAttempt).toHaveBeenCalledWith(
      'quiz-med-1',
      expect.objectContaining({
        totalQuestions: 3,
        correctAnswersCount: 1
      })
    );
  });

  it('Option 2: abandonWithoutSaving should stop timer and navigate to /courses without submitting', () => {
    component.initQuiz(mockCustomQuiz);
    component.openExitModal();

    component.abandonWithoutSaving();

    expect(component.showExitModal()).toBe(false);
    expect(mockQuizService.submitAttempt).not.toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/courses']);
  });

  it('Option 3: resumeSession should close modal and keep quiz active', () => {
    component.initQuiz(mockCustomQuiz);
    component.openExitModal();

    component.resumeSession();

    expect(component.showExitModal()).toBe(false);
    expect(component.isQuizFinished()).toBe(false);
  });

  // =========================================================================
  // 6. Volet Rétractable Mobile (Drawer / Bottom Sheet)
  // =========================================================================
  it('should toggle, open, and close the mobile drawer', () => {
    expect(component.isMobileDrawerOpen()).toBe(false);

    component.toggleMobileDrawer();
    expect(component.isMobileDrawerOpen()).toBe(true);

    component.toggleMobileDrawer();
    expect(component.isMobileDrawerOpen()).toBe(false);

    component.openMobileDrawer();
    expect(component.isMobileDrawerOpen()).toBe(true);

    component.closeMobileDrawer();
    expect(component.isMobileDrawerOpen()).toBe(false);
  });

  // =========================================================================
  // 7. Calculs Pédagogiques & Revue Détaillée Post-Examen
  // =========================================================================
  it('should accurately calculate score, note /20, XP, and filter review questions', () => {
    component.initQuiz(mockCustomQuiz);

    // Q1: Bonne réponse
    component.jumpToQuestion(0);
    component.selectChoice(mockCustomQuiz.questions[0].choices[0]); // isCorrect: true

    // Q2: Mauvaise réponse
    component.jumpToQuestion(1);
    component.selectChoice(mockCustomQuiz.questions[1].choices[1]); // isCorrect: false

    // Q3: Bonne réponse
    component.jumpToQuestion(2);
    component.selectChoice(mockCustomQuiz.questions[2].choices[0]); // isCorrect: true

    expect(component.correctAnswersCount()).toBe(2);
    expect(component.wrongAnswersCount()).toBe(1);
    expect(component.accuracyPercentage()).toBe(67);
    expect(component.noteSur20()).toBe(13.3);
    expect(component.calculatedScore()).toBe(20);
    // XP: 2 * 50 = 100 + bonus 50 (accuracy >= 60%) = 150
    expect(component.totalXp()).toBe(150);
    expect(component.mention()).toBe('Mention Assez Bien');

    // Filtres de revue
    component.reviewFilter.set('all');
    expect(component.reviewQuestions().length).toBe(3);

    component.reviewFilter.set('correct');
    expect(component.reviewQuestions().length).toBe(2);

    component.reviewFilter.set('wrong');
    expect(component.reviewQuestions().length).toBe(1);

    // Helpers
    expect(component.isQuestionAnsweredCorrectly(mockCustomQuiz.questions[0])).toBe(true);
    expect(component.isQuestionAnsweredCorrectly(mockCustomQuiz.questions[1])).toBe(false);
  });

  // =========================================================================
  // 8. Modal de Confirmation Normale de Fin de Séance
  // =========================================================================
  it('should handle standard submission confirm modal buttons', () => {
    component.initQuiz(mockCustomQuiz);

    component.requestFinishSession();
    expect(component.showConfirmModal()).toBe(true);

    component.cancelFinishSession();
    expect(component.showConfirmModal()).toBe(false);

    component.requestFinishSession();
    component.confirmFinishSession();
    expect(component.showConfirmModal()).toBe(false);
    expect(component.isQuizFinished()).toBe(true);
  });

  // =========================================================================
  // 9. Mode Focus Plein Écran
  // =========================================================================
  it('should toggle focus mode', () => {
    expect(component.isFocusMode()).toBe(false);
    component.toggleFocusMode();
    expect(component.isFocusMode()).toBe(true);
    component.toggleFocusMode();
    expect(component.isFocusMode()).toBe(false);
  });
});
