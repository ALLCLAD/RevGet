import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AdminStats {
  totalUsers: number;
  totalDocuments: number;
  totalQuizzes: number;
  totalQuestions: number;
  totalAttempts: number;
  groqModels: string[];
  geminiModels: string[];
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin`;

  readonly stats = signal<AdminStats | null>(null);
  readonly isLoading = signal<boolean>(false);

  loadStats(): Observable<AdminStats> {
    this.isLoading.set(true);
    return this.http.get<AdminStats>(`${this.baseUrl}/stats`).pipe(
      tap({
        next: (res) => {
          this.stats.set(res);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        }
      })
    );
  }
}
