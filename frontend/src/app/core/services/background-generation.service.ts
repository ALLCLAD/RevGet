import { Injectable, signal } from '@angular/core';

export interface BackgroundTask {
  documentPublicId: string;
  topic: string;
  questionCount: number;
  startedAt: Date;
  status: 'RUNNING' | 'COMPLETED' | 'ERROR';
}

@Injectable({
  providedIn: 'root'
})
export class BackgroundGenerationService {
  // Identifiants des documents pour lesquels l'utilisateur a cliqué sur "Continuer en arrière-plan"
  private readonly continuedInBackgroundDocs = signal<Set<string>>(new Set<string>());

  readonly activeGenerations = signal<BackgroundTask[]>([]);

  registerActiveGeneration(documentPublicId: string, topic: string, questionCount: number): void {
    this.activeGenerations.update((list) => [
      ...list.filter((t) => t.documentPublicId !== documentPublicId),
      {
        documentPublicId,
        topic,
        questionCount,
        startedAt: new Date(),
        status: 'RUNNING'
      }
    ]);
  }

  isGenerating(documentPublicId: string): boolean {
    return this.activeGenerations().some(
      (t) => t.documentPublicId === documentPublicId && t.status === 'RUNNING'
    );
  }

  markContinuedInBackground(documentPublicId: string, topic: string, questionCount: number): void {
    this.continuedInBackgroundDocs.update((set) => {
      const next = new Set(set);
      next.add(documentPublicId);
      return next;
    });

    this.registerActiveGeneration(documentPublicId, topic, questionCount);
  }

  unmarkContinuedInBackground(documentPublicId: string): void {
    this.continuedInBackgroundDocs.update((set) => {
      const next = new Set(set);
      next.delete(documentPublicId);
      return next;
    });
  }

  wasContinuedInBackground(documentPublicId: string): boolean {
    return this.continuedInBackgroundDocs().has(documentPublicId);
  }

  finishGeneration(documentPublicId: string): void {
    this.continuedInBackgroundDocs.update((set) => {
      const next = new Set(set);
      next.delete(documentPublicId);
      return next;
    });

    this.activeGenerations.update((list) =>
      list.filter((t) => t.documentPublicId !== documentPublicId)
    );
  }
}
