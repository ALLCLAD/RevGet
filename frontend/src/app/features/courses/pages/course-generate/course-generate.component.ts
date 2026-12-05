import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DocumentService } from '../../../../core/services/document.service';
import { QuizService } from '../../../../core/services/quiz.service';
import { AuthService } from '../../../../core/auth/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { BackgroundGenerationService } from '../../../../core/services/background-generation.service';
import { DocumentItem, DifficultyLevel, QcmSourceType, GenerateQuizRequest, cleanDocumentTitle, cleanOriginalName } from '../../../../core/models/qcm.model';

@Component({
  selector: 'app-course-generate',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './course-generate.component.html',
  styleUrls: ['./course-generate.component.scss']
})
export class CourseGenerateComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly documentService = inject(DocumentService);
  readonly quizService = inject(QuizService);
  readonly authService = inject(AuthService);
  readonly notificationService = inject(NotificationService);
  readonly backgroundGenerationService = inject(BackgroundGenerationService);

  getCleanTitle(doc?: DocumentItem | null): string {
    return doc ? cleanDocumentTitle(doc.title, doc.originalName) : 'Document';
  }

  getCleanOriginalName(doc?: DocumentItem | null): string {
    return doc ? cleanOriginalName(doc.originalName) : 'document';
  }

  readonly document = signal<DocumentItem | null>(null);
  readonly isLoadingDoc = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  // Formulaire de configuration
  readonly topic = signal<string>('');
  readonly sourceType = signal<QcmSourceType>('COURSE_MATERIAL');
  readonly difficulty = signal<DifficultyLevel>('MOYEN');
  readonly questionCount = signal<number>(30); // 20 à 300 questions

  // Métadonnées de détection automatique
  readonly isExistingMcqDetected = signal<boolean>(false);
  readonly detectedQuestionCount = signal<number>(0);
  readonly extractionChoice = signal<'ALL' | 'SAMPLE'>('ALL');
  readonly sampleSize = signal<number>(20);

  readonly difficultyLevels: { id: DifficultyLevel; label: string; desc: string }[] = [
    { id: 'FACILE', label: 'Fondamentaux', desc: 'Définitions & repères' },
    { id: 'MOYEN', label: 'Intermédiaire', desc: 'Compréhension & calculs' },
    { id: 'DIFFICILE', label: 'Avancé', desc: 'Cas pratiques & pièges' },
    { id: 'HARDCORE', label: 'Partiel Blanc', desc: 'Niveau concours strict' }
  ];

  // État de la génération (Timeline Spartan NG)
  readonly isGenerating = signal<boolean>(false);
  readonly currentStep = signal<number>(1);
  readonly stepLabels = [
    'Lecture du document & Extraction intelligente (OCR multimodal)',
    'Découpage sémantique & Détection des notions clés d’examen',
    'Synthèse des QCMs par lots dynamiques (25 questions / lot)',
    'Validation pédagogique & Compilation du paquet'
  ];
  readonly progressPercent = signal<number>(10);
  readonly currentLotStatus = signal<string>('Préparation des segments...');

  ngOnInit(): void {
    const docPublicId = this.route.snapshot.paramMap.get('id');
    if (!docPublicId) {
      this.router.navigate(['/courses']);
      return;
    }

    this.documentService.getDocument(docPublicId).subscribe({
      next: (doc) => {
        this.document.set(doc);
        this.topic.set(this.getCleanTitle(doc));

        // Détection automatique du type de document
        if (doc.detectedType && doc.detectedType !== 'COURSE_MATERIAL' && (doc.detectedQuestionCount || 0) > 0) {
          this.isExistingMcqDetected.set(true);
          this.sourceType.set(doc.detectedType);
          this.detectedQuestionCount.set(doc.detectedQuestionCount || 0);
          this.questionCount.set(doc.detectedQuestionCount || 30);
          this.extractionChoice.set('ALL');
        }

        // Si une génération est déjà active en arrière-plan pour ce document, reprendre la vue Stepper
        if (this.backgroundGenerationService.isGenerating(docPublicId)) {
          this.isGenerating.set(true);
          this.currentStep.set(3);
          this.progressPercent.set(65);
          this.currentLotStatus.set('Génération active en cours...');
          this.backgroundGenerationService.unmarkContinuedInBackground(docPublicId);
        }

        this.isLoadingDoc.set(false);
      },
      error: () => {
        this.errorMessage.set('Impossible de charger ce document. Vérifiez qu’il existe.');
        this.isLoadingDoc.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    // Si l'étudiant quitte l'écran alors que la génération tourne, la basculer automatiquement en arrière-plan
    const doc = this.document();
    if (doc && this.isGenerating()) {
      this.backgroundGenerationService.markContinuedInBackground(
        doc.publicId,
        this.topic().trim() || this.getCleanTitle(doc),
        this.questionCount()
      );
    }
  }

  setSourceType(type: QcmSourceType): void {
    this.sourceType.set(type);
    if (type === 'COURSE_MATERIAL') {
      this.isExistingMcqDetected.set(false);
      if (this.questionCount() < 20 || this.questionCount() > 300) {
        this.questionCount.set(30);
      }
    }
  }

  setExtractionChoice(choice: 'ALL' | 'SAMPLE'): void {
    this.extractionChoice.set(choice);
    if (choice === 'ALL') {
      this.questionCount.set(this.detectedQuestionCount() || 30);
    } else {
      this.questionCount.set(this.sampleSize());
    }
  }

  setSampleSize(size: number): void {
    this.sampleSize.set(size);
    if (this.extractionChoice() === 'SAMPLE') {
      this.questionCount.set(size);
    }
  }

  setDifficulty(diff: DifficultyLevel): void {
    this.difficulty.set(diff);
  }

  setQuestionCount(count: number): void {
    const clamped = Math.max(5, Math.min(count, 300));
    this.questionCount.set(clamped);
  }

  formatBytes(bytes: number): string {
    if (!bytes || bytes === 0) return '0 Mo';
    const mb = bytes / (1024 * 1024);
    if (mb < 0.1) {
      return `${(bytes / 1024).toFixed(1)} Ko`;
    }
    return `${mb.toFixed(1)} Mo`;
  }

  continueInBackground(): void {
    const doc = this.document();
    if (!doc) return;

    this.backgroundGenerationService.markContinuedInBackground(
      doc.publicId,
      this.topic().trim() || this.getCleanTitle(doc),
      this.questionCount()
    );

    // Redirection immédiate vers le dashboard avec query param pour afficher un toast discret
    this.router.navigate(['/dashboard'], {
      queryParams: { bgStarted: 'true', docTitle: this.getCleanTitle(doc) }
    });
  }

  launchGeneration(): void {
    const doc = this.document();
    if (!doc) return;

    this.errorMessage.set(null);
    this.isGenerating.set(true);
    this.currentStep.set(1);
    this.progressPercent.set(15);
    this.currentLotStatus.set('Analyse préliminaire du document...');

    // Simulation visuelle des premières micro-étapes de la timeline
    setTimeout(() => {
      if (this.isGenerating()) {
        this.currentStep.set(2);
        this.progressPercent.set(35);
        this.currentLotStatus.set('Extraction des concepts clés et des pièges fréquents...');
      }
    }, 1200);

    setTimeout(() => {
      if (this.isGenerating()) {
        this.currentStep.set(3);
        this.progressPercent.set(60);
        const totalLots = Math.ceil(this.questionCount() / 25);
        this.currentLotStatus.set(`Génération en cours du Lot 1 sur ${totalLots}...`);
      }
    }, 2800);

    const request: GenerateQuizRequest = {
      topic: this.topic().trim() || doc.title,
      documentPublicId: doc.publicId,
      difficulty: this.difficulty(),
      mode: 'ENTRAINEMENT',
      sourceType: this.sourceType(),
      questionCount: this.questionCount()
    };

    const docPublicId = doc.publicId;
    const cleanDocTitle = this.getCleanTitle(doc);
    const targetCount = this.questionCount();

    this.backgroundGenerationService.registerActiveGeneration(docPublicId, cleanDocTitle, targetCount);

    this.quizService.generateQuiz(request).subscribe({
      next: (quiz) => {
        const wasBackground = this.backgroundGenerationService.wasContinuedInBackground(docPublicId);
        this.backgroundGenerationService.finishGeneration(docPublicId);

        // Mettre à jour immédiatement la liste des cours et du dashboard
        this.documentService.loadUserDocuments().subscribe({ error: () => {} });

        if (wasBackground) {
          // L'étudiant est parti en arrière-plan -> Notification dédiée envoyée
          this.notificationService.addNotification({
            title: 'Entraînement prêt',
            message: `Entraînement prêt : ${cleanDocTitle} (${quiz.questionsCount || targetCount} QCMs)`,
            linkUrl: `/courses/${docPublicId}/preview`,
            type: 'QUIZ_READY'
          });
        } else {
          // Règle stricte : l'étudiant est resté jusqu'à 100% -> redirection directe, ZERO notification parasite
          this.currentStep.set(4);
          this.progressPercent.set(100);
          this.currentLotStatus.set('Compilation terminée avec succès !');

          setTimeout(() => {
            this.router.navigate([`/courses/${docPublicId}/preview`]);
          }, 1000);
        }
      },
      error: (err) => {
        const wasBackground = this.backgroundGenerationService.wasContinuedInBackground(docPublicId);
        this.backgroundGenerationService.finishGeneration(docPublicId);

        if (wasBackground) {
          this.notificationService.addNotification({
            title: 'Échec de génération',
            message: `La génération pour "${cleanDocTitle}" a échoué. Veuillez vérifier vos quotas.`,
            linkUrl: `/courses/${docPublicId}/generate`,
            type: 'INFO'
          });
        } else {
          this.isGenerating.set(false);
          this.errorMessage.set(
            err?.error?.message ||
            'Une erreur est survenue lors de la génération. Veuillez réessayer ou vérifier vos quotas journaliers.'
          );
        }
      }
    });
  }
}
