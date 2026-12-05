import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DocumentItem, DocumentCategory } from '../models/qcm.model';

@Injectable({
  providedIn: 'root'
})
export class DocumentService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/documents`;

  // Réactivité par Signals Angular 19+
  readonly documents = signal<DocumentItem[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isUploading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  /**
   * Récupère la liste de tous les documents de l'utilisateur connecté
   */
  loadUserDocuments(): Observable<DocumentItem[]> {
    this.isLoading.set(true);
    this.error.set(null);

    return this.http.get<DocumentItem[]>(this.baseUrl).pipe(
      tap({
        next: (docs) => {
          this.documents.set(docs);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Erreur lors du chargement des documents.');
          this.isLoading.set(false);
        }
      })
    );
  }

  /**
   * Téléverse et déclenche le parsing d'un document (PDF, Word, TXT)
   */
  uploadDocument(file: File, category?: DocumentCategory): Observable<DocumentItem> {
    this.isUploading.set(true);
    this.error.set(null);

    const formData = new FormData();
    formData.append('file', file);
    if (category) {
      formData.append('category', category);
    }

    return this.http.post<DocumentItem>(`${this.baseUrl}/upload`, formData).pipe(
      tap({
        next: (newDoc) => {
          // Ajout du nouveau document en haut de liste
          this.documents.update((prev) => [newDoc, ...prev]);
          this.isUploading.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message || 'Échec du téléversement du fichier.');
          this.isUploading.set(false);
        }
      })
    );
  }

  /**
   * Récupère un document précis par son publicId
   */
  getDocument(publicId: string): Observable<DocumentItem> {
    return this.http.get<DocumentItem>(`${this.baseUrl}/${publicId}`);
  }

  /**
   * Renomme le titre lisible d'un document
   */
  renameDocument(publicId: string, title: string): Observable<DocumentItem> {
    return this.http.patch<DocumentItem>(`${this.baseUrl}/${publicId}/title`, { title }).pipe(
      tap((updated) => {
        this.documents.update((docs) =>
          docs.map((d) => (d.publicId === publicId ? { ...d, title: updated.title } : d))
        );
      })
    );
  }

  /**
   * Supprime un document et ses entraînements associés
   */
  deleteDocument(publicId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${publicId}`).pipe(
      tap(() => {
        this.documents.update((docs) => docs.filter((d) => d.publicId !== publicId));
      })
    );
  }
}
