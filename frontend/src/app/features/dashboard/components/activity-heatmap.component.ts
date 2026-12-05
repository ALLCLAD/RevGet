import { Component, signal, ChangeDetectionStrategy, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface HeatmapDay {
  date: string;
  dayOfWeek: number; // 0 = Lundi, 6 = Dimanche
  count: number;
  level: 0 | 1 | 2 | 3;
}

export interface HeatmapWeek {
  weekIndex: number;
  days: HeatmapDay[];
}

@Component({
  selector: 'app-activity-heatmap',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity-heatmap.component.html',
  styleUrl: './activity-heatmap.component.scss'
})
export class ActivityHeatmapComponent {
  // 12 dernières semaines (84 jours)
  readonly weeksCount = 12;
  readonly dayLabels = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  // Saison académique active
  readonly activeSeason = signal<'HIVER' | 'AUTOMNE' | 'PRINTEMPS'>('HIVER');

  readonly seasonConfigs = {
    HIVER: {
      label: 'Session Hiver • Partiels',
      description: 'Période de révision intensive avant examens',
      accentColor: 'border-neutral-300 dark:border-neutral-700/80',
      badgeClass: 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-neutral-700'
    },
    AUTOMNE: {
      label: 'Automne • Rentrée',
      description: 'Consolidation des fondamentaux',
      accentColor: 'border-amber-500/30',
      badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
    },
    PRINTEMPS: {
      label: 'Printemps • 2nd Semestre',
      description: 'Entraînement de pointe & concours',
      accentColor: 'border-orange-500/30',
      badgeClass: 'bg-orange-500/10 text-orange-500 border-orange-500/30'
    }
  };

  cycleSeason(): void {
    const seasons: ('HIVER' | 'AUTOMNE' | 'PRINTEMPS')[] = ['HIVER', 'PRINTEMPS', 'AUTOMNE'];
    const nextIdx = (seasons.indexOf(this.activeSeason()) + 1) % seasons.length;
    this.activeSeason.set(seasons[nextIdx]);
  }

  // Zéro fausse donnée : initialisé proprement avec count = 0 pour tous les jours
  readonly weeks = computed<HeatmapWeek[]>(() => {
    const result: HeatmapWeek[] = [];
    const today = new Date();
    
    // Calculer le début : 12 semaines en arrière aligné sur le lundi
    const currentDay = (today.getDay() + 6) % 7; // Lundi = 0
    const totalDays = this.weeksCount * 7;
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - currentDay - (this.weeksCount - 1) * 7);

    let currentDate = new Date(startDate);

    for (let w = 0; w < this.weeksCount; w++) {
      const days: HeatmapDay[] = [];
      for (let d = 0; d < 7; d++) {
        days.push({
          date: currentDate.toISOString().split('T')[0],
          dayOfWeek: d,
          count: 0,
          level: 0
        });
        currentDate.setDate(currentDate.getDate() + 1);
      }
      result.push({ weekIndex: w, days });
    }

    return result;
  });

  readonly totalContributions = signal<number>(0);
  readonly currentStreak = signal<number>(0);
}
