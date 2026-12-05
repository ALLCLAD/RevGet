import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminService } from '../../../core/services/admin.service';

interface PeriodOption {
  value: number;
  label: string;
}

interface DailyChartPoint {
  day: string;
  groq: number;
  gemini: number;
}

interface LatencyPoint {
  period: string;
  groqLatency: number; // en ms
  geminiLatency: number; // en ms
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent implements OnInit {
  readonly adminService = inject(AdminService);

  readonly periods: PeriodOption[] = [
    { value: 7, label: '7 jours' },
    { value: 30, label: '30 jours' },
    { value: 90, label: '90 jours' }
  ];

  readonly selectedPeriod = signal<number>(30);

  // Spartan NG Interactive Bar Chart State
  readonly selectedChartMetric = signal<'groq' | 'gemini'>('groq');
  readonly hoveredBar = signal<number | null>(null);

  // Données interactives 30 jours (Spartan NG / TanStack Charts)
  readonly dailyGenerationData = signal<DailyChartPoint[]>([
    { day: '01 Nov', groq: 140, gemini: 65 },
    { day: '02 Nov', groq: 95, gemini: 40 },
    { day: '03 Nov', groq: 180, gemini: 85 },
    { day: '04 Nov', groq: 230, gemini: 110 },
    { day: '05 Nov', groq: 310, gemini: 145 },
    { day: '06 Nov', groq: 275, gemini: 130 },
    { day: '07 Nov', groq: 190, gemini: 90 },
    { day: '08 Nov', groq: 340, gemini: 160 },
    { day: '09 Nov', groq: 70, gemini: 30 },
    { day: '10 Nov', groq: 260, gemini: 120 },
    { day: '11 Nov', groq: 290, gemini: 135 },
    { day: '12 Nov', groq: 320, gemini: 150 },
    { day: '13 Nov', groq: 160, gemini: 75 },
    { day: '14 Nov', groq: 175, gemini: 80 },
    { day: '15 Nov', groq: 420, gemini: 190 },
    { day: '16 Nov', groq: 350, gemini: 160 },
    { day: '17 Nov', groq: 240, gemini: 115 },
    { day: '18 Nov', groq: 110, gemini: 50 },
    { day: '19 Nov', groq: 200, gemini: 95 },
    { day: '20 Nov', groq: 380, gemini: 175 },
    { day: '21 Nov', groq: 440, gemini: 210 }
  ]);

  readonly totalGroq = computed(() => {
    const realQuestions = this.adminService.stats()?.totalQuestions;
    if (realQuestions && realQuestions > 0) {
      return realQuestions;
    }
    return this.dailyGenerationData().reduce((acc, curr) => acc + curr.groq, 0);
  });

  readonly totalGemini = computed(() => {
    const realDocs = this.adminService.stats()?.totalDocuments;
    if (realDocs && realDocs > 0) {
      return realDocs;
    }
    return this.dailyGenerationData().reduce((acc, curr) => acc + curr.gemini, 0);
  });

  // Line Chart : Vitesse et Latence des Pipelines IA (Groq vs Gemini)
  readonly latencyData: LatencyPoint[] = [
    { period: 'Semaine 1', groqLatency: 185, geminiLatency: 85 },
    { period: 'Semaine 2', groqLatency: 305, geminiLatency: 195 },
    { period: 'Semaine 3', groqLatency: 235, geminiLatency: 120 },
    { period: 'Semaine 4', groqLatency: 270, geminiLatency: 188 }
  ];

  ngOnInit(): void {
    this.adminService.loadStats().subscribe({
      error: () => {}
    });
  }

  setMetric(metric: 'groq' | 'gemini'): void {
    this.selectedChartMetric.set(metric);
  }
}
