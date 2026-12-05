import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { DashboardComponent } from './dashboard.component';
import { AuthService } from '../../core/auth/auth.service';
import { QuizService } from '../../core/services/quiz.service';
import { DocumentService } from '../../core/services/document.service';
import { DocumentItem, QuizAttemptItem } from '../../core/models/qcm.model';

describe('DashboardComponent (Milestone 1 - Decluttering & Light Theme)', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  const mockDocuments: DocumentItem[] = [
    {
      publicId: 'doc-1',
      title: 'Droit Administratif',
      originalName: 'droit-admin.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024000,
      status: 'PARSED',
      hasQuiz: true,
      quizPublicId: 'quiz-1',
      questionCount: 20,
      createdAt: '2026-11-20T10:00:00Z'
    },
    {
      publicId: 'doc-2',
      title: 'Biochimie Clinique',
      originalName: 'biochimie.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileSize: 2048000,
      status: 'PARSED',
      hasQuiz: false,
      questionCount: 0,
      createdAt: '2026-11-21T14:30:00Z'
    }
  ];

  const mockAttempts: QuizAttemptItem[] = [
    {
      publicId: 'att-1',
      quizPublicId: 'quiz-1',
      quizTitle: 'Droit Administratif',
      score: 85,
      totalQuestions: 20,
      correctAnswersCount: 17,
      accuracyPercentage: 85,
      durationSeconds: 720,
      xpEarned: 150,
      completedAt: new Date().toISOString()
    }
  ];

  const mockAuthService = {
    currentUser: signal({
      publicId: 'user-abc',
      email: 'student@revget.com',
      fullName: 'Marie Curie',
      role: 'USER',
      dailyGenerationsUsed: 1,
      dailyGenerationsQuota: 5
    })
  };

  const mockQuizService = {
    userAttempts: signal<QuizAttemptItem[]>(mockAttempts),
    loadUserAttempts: vi.fn().mockReturnValue(of(mockAttempts))
  };

  const mockDocumentService = {
    documents: signal<DocumentItem[]>(mockDocuments),
    loadUserDocuments: vi.fn().mockReturnValue(of(mockDocuments))
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
        { provide: QuizService, useValue: mockQuizService },
        { provide: DocumentService, useValue: mockDocumentService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create the dashboard component with mocked dependencies', () => {
    expect(component).toBeTruthy();
  });

  it('R1: should NOT contain redundant search bar in the dashboard header', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const searchInput = compiled.querySelector('input[placeholder="Rechercher un cours..."]');
    expect(searchInput).toBeNull();
  });

  it('R2: should NOT contain the 4 KPI Bento cards row', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const textContent = compiled.textContent || '';

    // The KPI Bento card headers & subtitles must not exist
    expect(textContent).not.toContain('Précision globale');
    expect(textContent).not.toContain('Questions résolues');
    expect(textContent).not.toContain('Temps cumulé');
    expect(textContent).not.toContain('Moyenne QCMs');
    expect(textContent).not.toContain('Items assimilés');
    expect(textContent).not.toContain('Focus total');

    // The 4-column Bento grid must not be present
    const bentoGrid = compiled.querySelector('.grid-cols-2.lg\\:grid-cols-4');
    expect(bentoGrid).toBeNull();
  });

  it('R3: should render all revision cards with mineral light surfaces (bg-white) and NO alternating bg-neutral-900 in light mode', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const revisionCards = compiled.querySelectorAll('section[aria-label="Espace de travail et révisions"] .space-y-4 > div');

    expect(revisionCards.length).toBeGreaterThan(0);

    revisionCards.forEach((card) => {
      const classList = card.className;

      // Must have mineral light mode surface
      expect(classList).toContain('bg-white');
      expect(classList).toContain('dark:bg-[#18181B]');
      expect(classList).toContain('dark:border-neutral-700/80');

      // Must NOT contain alternating dark surface in light mode
      expect(classList).not.toContain('bg-neutral-900');
      expect(classList.split(/\s+/)).not.toContain('border-neutral-800');
    });

    // Check card titles: should use text-neutral-900 dark:text-white
    const cardTitles = compiled.querySelectorAll('section[aria-label="Espace de travail et révisions"] h3');
    expect(cardTitles.length).toBeGreaterThan(0);
    cardTitles.forEach((title) => {
      expect(title.className).toContain('text-neutral-900');
      expect(title.className).toContain('dark:text-white');
    });
  });

  it('R4: should balance the two panes with col-span-8 (left) and col-span-4 (right)', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    // Left pane
    const leftPane = compiled.querySelector('section.lg\\:col-span-8');
    expect(leftPane).toBeTruthy();
    expect(leftPane?.textContent).toContain('Mes entraînements');

    // Heatmap should be in left pane
    const heatmap = leftPane?.querySelector('app-activity-heatmap');
    expect(heatmap).toBeTruthy();

    // Right pane
    const rightPane = compiled.querySelector('aside.lg\\:col-span-4');
    expect(rightPane).toBeTruthy();
    expect(rightPane?.textContent).toContain('Session Focus Express');
    expect(rightPane?.textContent).toContain('Aujourd\'hui');
    expect(rightPane?.textContent).toContain('Objectif quotidien');
  });

  it('should maintain todayQuestionsAnswered for the right-pane daily goal widget', () => {
    expect(component.todayQuestionsAnswered()).toBe(20);
    expect(component.todayQuestionsTarget()).toBe(20);

    const compiled = fixture.nativeElement as HTMLElement;
    const dailyGoal = compiled.querySelector('aside.lg\\:col-span-4');
    expect(dailyGoal?.textContent).toContain('20 / 20 QCMs');
  });

  it('should filter revisions by tab and keep searchQuery reactive', () => {
    expect(component.filteredRevisions().length).toBe(2);

    // Switch to COMPLETED tab (doc-1 has 85% accuracy so it matches)
    component.setActiveTab('COMPLETED');
    expect(component.filteredRevisions().length).toBe(1);
    expect(component.filteredRevisions()[0].title).toBe('Droit Administratif');

    // Switch back to RECENTS
    component.setActiveTab('RECENTS');
    expect(component.filteredRevisions().length).toBe(2);

    // Programmatic searchQuery test
    component.searchQuery.set('Biochimie');
    expect(component.filteredRevisions().length).toBe(1);
    expect(component.filteredRevisions()[0].title).toBe('Biochimie Clinique');
  });

  it('should toggle quick start card', () => {
    expect(component.showQuickStart()).toBe(false);
    component.toggleQuickStart();
    expect(component.showQuickStart()).toBe(true);
    component.toggleQuickStart();
    expect(component.showQuickStart()).toBe(false);
  });

  it('should format focus express timer and handle controls', () => {
    expect(component.focusTimerFormatted()).toBe('15:00');

    component.setFocusDuration(20);
    expect(component.focusDurationMinutes()).toBe(20);
    expect(component.focusTimerFormatted()).toBe('20:00');

    component.resetFocusExpress();
    expect(component.focusTimerFormatted()).toBe('20:00');
  });
});
