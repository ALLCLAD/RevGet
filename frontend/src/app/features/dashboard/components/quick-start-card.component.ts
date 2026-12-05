import { Component, signal, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { DocumentService } from '../../../core/services/document.service';
import { QuizService } from '../../../core/services/quiz.service';
import { cleanDocumentTitle } from '../../../core/models/qcm.model';

export type QuestionVolume = '20' | '50' | '100';

@Component({
  selector: 'app-quick-start-card',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quick-start-card.component.html',
  styleUrl: './quick-start-card.component.scss'
})
export class QuickStartCardComponent {
  private readonly router = inject(Router);
  private readonly documentService = inject(DocumentService);
  private readonly quizService = inject(QuizService);

  readonly isDragging = signal<boolean>(false);
  readonly selectedFile = signal<File | null>(null);
  readonly selectedVolume = signal<QuestionVolume>('20');
  readonly isProcessing = signal<boolean>(false);

  readonly modes: { id: QuestionVolume; label: string }[] = [
    { id: '20', label: '20 QCMs' },
    { id: '50', label: '50 QCMs' },
    { id: '100', label: '100 QCMs' }
  ];

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    if (event.dataTransfer && event.dataTransfer.files.length > 0) {
      const file = event.dataTransfer.files[0];
      if (file.name.toLowerCase().endsWith('.pdf') || file.name.toLowerCase().endsWith('.docx') || file.name.toLowerCase().endsWith('.txt')) {
        this.selectedFile.set(file);
      }
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile.set(input.files[0]);
    }
  }

  removeFile(): void {
    this.selectedFile.set(null);
  }

  setVolume(volume: QuestionVolume): void {
    this.selectedVolume.set(volume);
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' o';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko';
    return (bytes / (1024 * 1024)).toFixed(1) + ' Mo';
  }

  generate(): void {
    const file = this.selectedFile();
    if (!file) {
      // Si aucun fichier sélectionné, redirection vers /courses pour importer
      this.router.navigate(['/courses']);
      return;
    }

    this.isProcessing.set(true);
    this.documentService.uploadDocument(file).subscribe({
      next: (doc) => {
        const count = parseInt(this.selectedVolume(), 10) || 20;
        const cleanTopic = cleanDocumentTitle(doc.title, doc.originalName);
        this.quizService.generateQuiz({
          topic: cleanTopic,
          documentPublicId: doc.publicId,
          difficulty: 'MOYEN',
          mode: 'CHALLENGE_TEMPS',
          sourceType: 'COURSE_MATERIAL',
          sessionDurationMinutes: 30,
          questionCount: count
        }).subscribe({
          next: (quiz) => {
            this.isProcessing.set(false);
            this.router.navigate(['/quiz', quiz.publicId]);
          },
          error: () => {
            this.isProcessing.set(false);
            this.router.navigate(['/courses']);
          }
        });
      },
      error: () => {
        this.isProcessing.set(false);
        this.router.navigate(['/courses']);
      }
    });
  }
}
