import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DocumentService } from '../../core/services/document.service';
import { QuizService } from '../../core/services/quiz.service';
import { AuthService } from '../../core/auth/auth.service';
import { DocumentItem, DocumentCategory, cleanDocumentTitle, cleanOriginalName } from '../../core/models/qcm.model';
import { CategorySelectorComponent } from './category-selector.component';

@Component({
  selector: 'app-courses',
  standalone: true,
  imports: [CommonModule, FormsModule, CategorySelectorComponent],
  templateUrl: './courses.component.html',
  styleUrls: ['./courses.component.scss']
})
export class CoursesComponent implements OnInit {
  readonly documentService = inject(DocumentService);
  readonly quizService = inject(QuizService);
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  // Formatting helpers
  getCleanTitle(doc: DocumentItem): string {
    return cleanDocumentTitle(doc.title, doc.originalName);
  }

  getCleanOriginalName(doc: DocumentItem): string {
    return cleanOriginalName(doc.originalName);
  }

  // Filters & search
  readonly searchQuery = signal<string>('');
  readonly isDragging = signal<boolean>(false);
  readonly uploadError = signal<string | null>(null);
  readonly editingDocId = signal<string | null>(null);
  readonly editingTitle = signal<string>('');

  // Category selection
  selectedCategory: DocumentCategory = 'COURSE_MATERIAL';

  // Documents filtered
  readonly filteredDocuments = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const docs = this.documentService.documents();
    if (!query) return docs;
    return docs.filter(
      d =>
        (d.title && d.title.toLowerCase().includes(query)) ||
        (d.originalName && d.originalName.toLowerCase().includes(query)) ||
        (d.summary && d.summary.toLowerCase().includes(query))
    );
  });

  ngOnInit(): void {
    this.documentService.loadUserDocuments().subscribe({ error: () => {} });
  }

  // Drag & drop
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
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.handleFile(event.dataTransfer.files[0]);
    }
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleFile(input.files[0]);
      input.value = '';
    }
  }

  private handleFile(file: File): void {
    this.uploadError.set(null);

    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      this.uploadError.set('Le fichier dépasse la taille maximale autorisée (100 Mo).');
      return;
    }

    const validExtensions = ['.pdf', '.docx', '.txt'];
    const fileNameLower = file.name.toLowerCase();
    const isValid = validExtensions.some(ext => fileNameLower.endsWith(ext));

    if (!isValid) {
      this.uploadError.set('Format de fichier non supporté. Veuillez choisir un fichier PDF, DOCX ou TXT.');
      return;
    }

    this.documentService.uploadDocument(file, this.selectedCategory).subscribe({
      next: doc => {
        this.router.navigate(['/courses', doc.publicId, 'generate']);
      },
      error: err => {
        this.uploadError.set(err?.error?.message || 'Erreur lors du téléversement du cours.');
      }
    });
  }

  // Card actions
  onCardClick(doc: DocumentItem): void {
    if (doc.hasQuiz) {
      this.openPreview(doc);
    } else {
      this.openGenerate(doc);
    }
  }

  openGenerate(doc: DocumentItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.router.navigate(['/courses', doc.publicId, 'generate']);
  }

  openPreview(doc: DocumentItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.router.navigate(['/courses', doc.publicId, 'preview']);
  }

  // Inline rename
  startRename(doc: DocumentItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.editingDocId.set(doc.publicId);
    this.editingTitle.set(this.getCleanTitle(doc));
  }

  cancelRename(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.editingDocId.set(null);
  }

  saveRename(doc: DocumentItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const newTitle = this.editingTitle().trim();
    if (!newTitle || newTitle === doc.title) {
      this.editingDocId.set(null);
      return;
    }
    this.documentService.renameDocument(doc.publicId, newTitle).subscribe({
      next: () => {
        this.editingDocId.set(null);
      },
      error: () => {
        this.editingDocId.set(null);
      }
    });
  }

  // Delete
  deleteDoc(doc: DocumentItem, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const confirmMsg = `Voulez-vous vraiment supprimer le document « ${doc.title || doc.originalName} » ?`;
    if (window.confirm(confirmMsg)) {
      this.documentService.deleteDocument(doc.publicId).subscribe({
        error: err => {
          alert(err?.error?.message || 'Échec de la suppression du document.');
        }
      });
    }
  }

  // Utility
  formatBytes(bytes: number): string {
    if (!bytes || bytes === 0) return '0 Ko';
    const k = 1024;
    const sizes = ['Octets', 'Ko', 'Mo', 'Go'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
