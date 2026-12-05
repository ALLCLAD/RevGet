import {
  Component,
  inject,
  OnInit,
  OnDestroy,
  signal,
  computed,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { QuizService } from '../../core/services/quiz.service';
import { DocumentService } from '../../core/services/document.service';
import { cleanDocumentTitle, DocumentItem, QuizAttemptItem } from '../../core/models/qcm.model';
import { ActivityHeatmapComponent } from './components/activity-heatmap.component';
import { QuickStartCardComponent } from './components/quick-start-card.component';

export type DashboardTab = 'RECENTS' | 'TODAY' | 'UPCOMING' | 'COMPLETED';

export interface DashboardRevisionItem {
  id: string;
  title: string;
  originalName: string;
  documentPublicId?: string;
  quizPublicId?: string;
  hasQuiz: boolean;
  questionCount: number;
  progressPercent: number;
  lastScore?: number;
  badgeLabel: string;
  dateStr: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ActivityHeatmapComponent,
    QuickStartCardComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, OnDestroy {
  readonly authService = inject(AuthService);
  readonly quizService = inject(QuizService);
  readonly documentService = inject(DocumentService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly user = this.authService.currentUser;

  // Date du jour formatée
  readonly currentDate = signal<string>('');
  private clockTimerId: any = null;

  // Semaine académique en cours (Bandeau 7 jours inspiré du Mockup Référence)
  readonly selectedDateStr = signal<string>('');
  readonly currentWeekDays = computed(() => {
    const now = new Date();
    const currentDay = now.getDay(); // 0 = Dimanche, 1 = Lundi...
    // Calcul du Lundi de la semaine en cours
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);

    const days = [];
    const dayNames = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const isToday = d.toDateString() === now.toDateString();
      const dateStr = d.toISOString().split('T')[0];

      // Jour J examen fictif ou révisions (ex: dans 14 jours)
      const isExamDay = i === 5; // Samedi = Galop d'essai

      days.push({
        name: dayNames[i],
        dayNumber: d.getDate(),
        dateStr,
        isToday,
        isExamDay,
        hasActivity: isToday || i < 3
      });
    }
    return days;
  });

  selectWeekDay(dateStr: string): void {
    this.selectedDateStr.set(dateStr);
  }

  // Bento KPIs calculés depuis les données réelles
  readonly successRate = signal<number>(0);
  readonly totalQuestions = signal<number>(0);
  readonly streakDays = signal<number>(0);
  readonly studyHours = signal<number>(0);
  readonly studyMinutes = signal<number>(0);

  // Objectif du jour
  readonly todayQuestionsAnswered = signal<number>(0);
  readonly todayQuestionsTarget = signal<number>(20);
  readonly dailyGoalPercent = computed(() => {
    const target = this.todayQuestionsTarget();
    if (target <= 0) return 0;
    return Math.min(100, Math.round((this.todayQuestionsAnswered() / target) * 100));
  });

  // Toast de génération en arrière-plan
  readonly showBgToast = signal<boolean>(false);
  readonly bgDocTitle = signal<string>('');

  // Barre de recherche et onglets de révision
  readonly searchQuery = signal<string>('');
  readonly activeTab = signal<DashboardTab>('RECENTS');
  readonly showQuickStart = signal<boolean>(false);

  // Widget Focus Express
  readonly focusDurationMinutes = signal<number>(15);
  readonly focusRemainingSeconds = signal<number>(15 * 60);
  readonly focusIsRunning = signal<boolean>(false);
  private focusIntervalId: any = null;

  readonly focusTimerFormatted = computed(() => {
    const totalSecs = this.focusRemainingSeconds();
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  });

  // Calcul réactif des cartes de révision depuis les documents et quiz réels
  readonly allRevisions = computed<DashboardRevisionItem[]>(() => {
    const docs = this.documentService.documents();
    const attempts = this.quizService.userAttempts();

    return docs.map((doc: DocumentItem) => {
      // Recherche de la tentative la plus récente pour ce quiz
      let progress = 0;
      let lastScore: number | undefined;

      if (doc.quizPublicId && attempts && attempts.length > 0) {
        const attempt = attempts.find((a: QuizAttemptItem) => a.quizPublicId === doc.quizPublicId);
        if (attempt) {
          progress = Math.round(attempt.accuracyPercentage || 0);
          lastScore = progress;
        } else if (doc.hasQuiz) {
          progress = 15; // Quiz généré, prêt à être commencé
        }
      }

      let dateFormatted = 'Récemment';
      if (doc.createdAt) {
        try {
          const d = new Date(doc.createdAt);
          dateFormatted = new Intl.DateTimeFormat('fr-FR', {
            day: 'numeric',
            month: 'short'
          }).format(d);
        } catch {}
      }

      return {
        id: doc.publicId,
        title: cleanDocumentTitle(doc.title, doc.originalName),
        originalName: doc.originalName,
        documentPublicId: doc.publicId,
        quizPublicId: doc.quizPublicId,
        hasQuiz: !!doc.hasQuiz,
        questionCount: doc.questionCount || 0,
        progressPercent: progress,
        lastScore,
        badgeLabel: doc.hasQuiz ? `${doc.questionCount || 0} QCMs` : 'Non généré',
        dateStr: dateFormatted
      };
    });
  });

  // Nombre de révisions actives
  readonly activeRevisionsCount = computed(() => {
    return this.allRevisions().filter((r) => r.hasQuiz).length;
  });

  // Filtrage selon onglet et recherche
  readonly filteredRevisions = computed<DashboardRevisionItem[]>(() => {
    const list = this.allRevisions();
    const tab = this.activeTab();
    const query = this.searchQuery().trim().toLowerCase();

    let tabFiltered = list;
    if (tab === 'RECENTS') {
      tabFiltered = list.slice(0, 8);
    } else if (tab === 'TODAY') {
      tabFiltered = list.filter((r) => r.hasQuiz && r.progressPercent < 100).slice(0, 5);
      if (tabFiltered.length === 0) {
        tabFiltered = list.slice(0, 3);
      }
    } else if (tab === 'UPCOMING') {
      tabFiltered = list.filter((r) => !r.hasQuiz || r.progressPercent < 50);
    } else if (tab === 'COMPLETED') {
      tabFiltered = list.filter((r) => r.progressPercent >= 70);
    }

    if (!query) {
      return tabFiltered;
    }

    return tabFiltered.filter(
      (r) =>
        r.title.toLowerCase().includes(query) ||
        r.originalName.toLowerCase().includes(query)
    );
  });

  ngOnInit(): void {
    this.updateDate();
    this.clockTimerId = setInterval(() => {
      this.updateDate();
    }, 60000);

    // Chargement des documents et des tentatives réelles
    this.documentService.loadUserDocuments().subscribe({ error: () => {} });

    this.quizService.loadUserAttempts().subscribe({
      next: (attempts) => {
        if (attempts && attempts.length > 0) {
          const totalQ = attempts.reduce((acc, curr) => acc + (curr.totalQuestions || 0), 0);
          const totalCorrect = attempts.reduce((acc, curr) => acc + (curr.correctAnswersCount || 0), 0);
          const avgRate = totalQ > 0 ? Math.round((totalCorrect / totalQ) * 100) : 0;
          const totalSecs = attempts.reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0);
          const hours = Math.floor(totalSecs / 3600);
          const minutes = Math.floor((totalSecs % 3600) / 60);

          this.totalQuestions.set(totalQ);
          this.successRate.set(avgRate);
          this.studyHours.set(hours);
          this.studyMinutes.set(minutes);

          const todayStr = new Date().toISOString().slice(0, 10);
          const todayCount = attempts
            .filter((a) => a.completedAt && a.completedAt.startsWith(todayStr))
            .reduce((acc, curr) => acc + (curr.totalQuestions || 0), 0);
          this.todayQuestionsAnswered.set(todayCount);
        }
      },
      error: () => {}
    });

    // Capture des paramètres de notification en arrière-plan
    this.route.queryParams.subscribe((params) => {
      if (params['bgStarted'] === 'true') {
        this.bgDocTitle.set(params['docTitle'] || 'votre cours');
        this.showBgToast.set(true);
        setTimeout(() => {
          this.showBgToast.set(false);
        }, 8000);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.clockTimerId) {
      clearInterval(this.clockTimerId);
    }
    if (this.focusIntervalId) {
      clearInterval(this.focusIntervalId);
    }
  }

  setActiveTab(tab: DashboardTab): void {
    this.activeTab.set(tab);
  }

  toggleQuickStart(): void {
    this.showQuickStart.update((v) => !v);
  }

  closeBgToast(): void {
    this.showBgToast.set(false);
  }

  // Contrôles du Widget Focus Express
  setFocusDuration(minutes: number): void {
    if (this.focusIsRunning()) {
      this.pauseFocusExpress();
    }
    this.focusDurationMinutes.set(minutes);
    this.focusRemainingSeconds.set(minutes * 60);
  }

  toggleFocusExpress(): void {
    if (this.focusIsRunning()) {
      this.pauseFocusExpress();
    } else {
      this.startFocusExpress();
    }
  }

  startFocusExpress(): void {
    this.focusIsRunning.set(true);
    this.focusIntervalId = setInterval(() => {
      const remaining = this.focusRemainingSeconds() - 1;
      if (remaining <= 0) {
        this.pauseFocusExpress();
        this.focusRemainingSeconds.set(0);
      } else {
        this.focusRemainingSeconds.set(remaining);
      }
    }, 1000);
  }

  pauseFocusExpress(): void {
    this.focusIsRunning.set(false);
    if (this.focusIntervalId) {
      clearInterval(this.focusIntervalId);
      this.focusIntervalId = null;
    }
  }

  resetFocusExpress(): void {
    this.pauseFocusExpress();
    this.focusRemainingSeconds.set(this.focusDurationMinutes() * 60);
  }

  launchFirstAvailableQuiz(): void {
    const list = this.allRevisions();
    const ready = list.find((r) => r.hasQuiz && r.quizPublicId);
    if (ready && ready.quizPublicId) {
      this.router.navigate([`/quiz/${ready.quizPublicId}`]);
    } else if (list.length > 0 && list[0].documentPublicId) {
      this.router.navigate([`/courses/${list[0].documentPublicId}/generate`]);
    } else {
      this.router.navigate(['/courses']);
    }
  }

  private updateDate(): void {
    const now = new Date();
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    };
    const formattedDate = new Intl.DateTimeFormat('fr-FR', options).format(now);
    this.currentDate.set(formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1));
  }
}
