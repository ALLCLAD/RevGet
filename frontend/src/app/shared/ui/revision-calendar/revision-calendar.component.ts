import {
  Component,
  OnInit,
  signal,
  computed,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';

export interface CalendarEvent {
  id: string;
  title: string;
  category: 'sprint' | 'course' | 'exam' | 'focus';
  score?: number;
  durationMinutes?: number;
  questionsCount?: number;
}

export interface CalendarDay {
  date: Date;
  dateStr: string; // YYYY-MM-DD
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  events: CalendarEvent[];
  totalQuestions: number;
  totalMinutes: number;
}

@Component({
  selector: 'app-revision-calendar',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-white dark:bg-neutral-800 rounded-3xl p-5 sm:p-7 border border-neutral-300 dark:border-neutral-700 shadow-xs transition-colors">
      
      <!-- EN-TÊTE : TITRE, MOIS EN COURS & NAVIGATION -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-700">
        <div>
          <div class="flex items-center gap-2">
            <span class="size-2 rounded-full bg-neutral-800 dark:bg-neutral-200"></span>
            <h3 class="text-base sm:text-lg font-bold text-neutral-800 dark:text-neutral-200">
              Calendrier des Révisions & Objectifs
            </h3>
          </div>
          <p class="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Visualisez vos sessions d'étude, régularité et séries au fil des semaines.
          </p>
        </div>

        <!-- Commandes de navigation : Précédent, Aujourd'hui, Suivant -->
        <div class="flex items-center gap-2 self-start sm:self-auto">
          <!-- Nom du mois et année en grand -->
          <div class="px-3.5 py-1.5 rounded-2xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-xs sm:text-sm font-bold text-neutral-800 dark:text-neutral-200 min-w-[140px] text-center capitalize">
            {{ currentMonthYearLabel() }}
          </div>

          <button
            type="button"
            (click)="previousMonth()"
            title="Mois précédent"
            class="size-9 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center transition-colors shadow-2xs"
          >
            <svg class="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
            </svg>
          </button>

          <button
            type="button"
            (click)="goToToday()"
            class="px-3 h-9 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold flex items-center justify-center transition-colors"
          >
            Aujourd'hui
          </button>

          <button
            type="button"
            (click)="nextMonth()"
            title="Mois suivant"
            class="size-9 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 flex items-center justify-center transition-colors shadow-2xs"
          >
            <svg class="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- LÉGENDE RAPIDE & STATISTIQUES MENSUELLES (Nuances monochromes contrastées) -->
      <div class="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-neutral-200 dark:border-neutral-700 text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
        <!-- Badges explicatifs monochromes -->
        <div class="flex flex-wrap items-center gap-3">
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-neutral-800 dark:bg-neutral-200"></span>
            Sprint QCM
          </span>
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-neutral-600 dark:text-neutral-400"></span>
            Cours & Fiches
          </span>
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-neutral-400 dark:bg-neutral-600"></span>
            Examen Blanc
          </span>
          <span class="flex items-center gap-1.5">
            <span class="size-2 rounded-full border border-neutral-400 dark:border-neutral-500 bg-neutral-200 dark:bg-neutral-700"></span>
            Focus Timer
          </span>
        </div>

        <!-- Métriques du mois sélectionné -->
        <div class="flex items-center gap-3 font-semibold">
          <span class="text-neutral-700 dark:text-neutral-300">
            {{ monthQuestionsCount() }} questions révisées
          </span>
          <span>•</span>
          <span class="text-neutral-800 dark:text-neutral-200 font-bold">
            {{ monthFocusHours() }}h de travail actif
          </span>
        </div>
      </div>

      <!-- GRILLE DES JOURS DE LA SEMAINE (LUN - DIM) -->
      <div class="grid grid-cols-7 gap-1 sm:gap-2 pt-4 pb-2 text-center text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
        <div>Lun</div>
        <div>Mar</div>
        <div>Mer</div>
        <div>Jeu</div>
        <div>Ven</div>
        <div>Sam</div>
        <div>Dim</div>
      </div>

      <!-- GRILLE DES SEMAINES SUPERPOSÉES (7 colonnes, 5-6 rangées superposées) -->
      <div class="grid grid-cols-7 gap-1.5 sm:gap-2.5">
        @for (day of calendarDays(); track day.dateStr) {
          <div
            (click)="selectDay(day)"
            class="group relative min-h-[85px] sm:min-h-[110px] p-1.5 sm:p-2 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between"
            [class.bg-white]="day.isCurrentMonth && !day.isSelected"
            [class.dark:bg-neutral-800]="day.isCurrentMonth && !day.isSelected"
            [class.bg-neutral-50/50]="!day.isCurrentMonth && !day.isSelected"
            [class.dark:bg-neutral-900/50]="!day.isCurrentMonth && !day.isSelected"
            [class.border-neutral-200]="!day.isSelected"
            [class.dark:border-neutral-700]="!day.isSelected"
            [class.border-neutral-800]="day.isSelected"
            [class.dark:border-neutral-200]="day.isSelected"
            [class.ring-2]="day.isSelected"
            [class.ring-neutral-800/20]="day.isSelected"
            [class.dark:ring-neutral-200/20]="day.isSelected"
            [class.bg-neutral-100/80]="day.isSelected"
            [class.dark:bg-neutral-700/80]="day.isSelected"
            [class.hover:border-neutral-400]="!day.isSelected"
            [class.dark:hover:border-neutral-500]="!day.isSelected"
            [class.opacity-40]="!day.isCurrentMonth"
          >
            <!-- Ligne supérieure de la case : Numéro du jour + point discret #FF5A1F pour aujourd'hui -->
            <div class="flex items-center justify-between">
              <div class="flex flex-col items-center">
                <span
                  class="size-6 sm:size-7 flex items-center justify-center rounded-full text-xs sm:text-sm font-bold font-mono transition-transform group-hover:scale-105"
                  [class.bg-neutral-800]="day.isToday"
                  [class.text-white]="day.isToday"
                  [class.dark:bg-neutral-200]="day.isToday"
                  [class.dark:text-neutral-900]="day.isToday"
                  [class.shadow-xs]="day.isToday"
                  [class.text-neutral-800]="!day.isToday && day.isCurrentMonth"
                  [class.dark:text-neutral-200]="!day.isToday && day.isCurrentMonth"
                  [class.text-neutral-400]="!day.isCurrentMonth"
                >
                  {{ day.dayNumber }}
                </span>
                @if (day.isToday) {
                  <!-- Petit point orange chirurgical (#FF5A1F) sous la date du jour actuel -->
                  <span class="size-1 rounded-full bg-[#FF5A1F] mt-0.5"></span>
                }
              </div>

              @if (day.events.length > 0) {
                <span class="size-1.5 sm:size-2 rounded-full bg-neutral-900 dark:bg-neutral-100"></span>
              }
            </div>

            <!-- Événements / Activités de la journée (Nuances de gris contrastées) -->
            <div class="mt-1 space-y-1 overflow-hidden">
              @for (evt of day.events.slice(0, 2); track evt.id) {
                <div
                  class="truncate px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-semibold leading-tight border"
                  [class.bg-neutral-900]="evt.category === 'sprint'"
                  [class.text-white]="evt.category === 'sprint'"
                  [class.dark:bg-white]="evt.category === 'sprint'"
                  [class.dark:text-neutral-950]="evt.category === 'sprint'"
                  [class.border-transparent]="evt.category === 'sprint'"
                  [class.bg-neutral-200]="evt.category === 'course'"
                  [class.text-neutral-800]="evt.category === 'course'"
                  [class.dark:bg-neutral-800]="evt.category === 'course'"
                  [class.dark:text-neutral-200]="evt.category === 'course'"
                  [class.border-neutral-300/80]="evt.category === 'course'"
                  [class.dark:border-neutral-700/80]="evt.category === 'course'"
                  [class.bg-neutral-100]="evt.category === 'exam'"
                  [class.text-neutral-900]="evt.category === 'exam'"
                  [class.dark:bg-neutral-800/80]="evt.category === 'exam'"
                  [class.dark:text-neutral-100]="evt.category === 'exam'"
                  [class.border-neutral-300]="evt.category === 'exam'"
                  [class.dark:border-neutral-700]="evt.category === 'exam'"
                  [class.bg-neutral-50]="evt.category === 'focus'"
                  [class.text-neutral-700]="evt.category === 'focus'"
                  [class.dark:bg-neutral-900]="evt.category === 'focus'"
                  [class.dark:text-neutral-300]="evt.category === 'focus'"
                  [class.border-neutral-300]="evt.category === 'focus'"
                  [class.dark:border-neutral-700]="evt.category === 'focus'"
                  [title]="evt.title"
                >
                  {{ evt.title }}
                </div>
              }

              @if (day.events.length > 2) {
                <span class="text-[9px] font-bold text-neutral-400 pl-0.5">
                  +{{ day.events.length - 2 }} autre(s)
                </span>
              }
            </div>

            <!-- Pied de case : Nombre de questions révisées si > 0 -->
            <div class="flex items-center justify-between text-[9px] text-neutral-400 mt-1">
              @if (day.totalQuestions > 0) {
                <span class="font-mono font-bold text-neutral-600 dark:text-neutral-300">
                  {{ day.totalQuestions }} QCM
                </span>
              } @else {
                <span></span>
              }

              @if (day.totalMinutes > 0) {
                <span class="font-mono font-medium text-neutral-500 dark:text-neutral-400">
                  {{ day.totalMinutes }}m
                </span>
              }
            </div>

          </div>
        }
      </div>

      <!-- BANDEAU DE DÉTAIL DE LA JOURNÉE SÉLECTIONNÉE -->
      @if (selectedDay(); as sDay) {
        <div class="mt-6 p-4 sm:p-5 rounded-2xl bg-neutral-100 dark:bg-neutral-900/60 border border-neutral-300 dark:border-neutral-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700 capitalize">
                {{ formatSelectedDate(sDay.date) }}
              </span>
              @if (sDay.isToday) {
                <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-100 dark:bg-neutral-200 dark:text-neutral-900">
                  Aujourd'hui
                </span>
              }
            </div>

            <p class="text-xs text-neutral-600 dark:text-neutral-400">
              @if (sDay.events.length > 0) {
                {{ sDay.events.length }} session(s) effectuée(s) : {{ sDay.totalQuestions }} questions révisées pour {{ sDay.totalMinutes }} minutes de concentration.
              } @else {
                Aucune session enregistrée pour cette journée. Prenez 15 minutes pour vous entraîner !
              }
            </p>
          </div>

          <!-- Actions rapides pour la journée -->
          <div class="flex items-center gap-2">
            @if (sDay.events.length > 0) {
              <div class="flex -space-x-1 overflow-hidden mr-2">
                @for (ev of sDay.events; track ev.id) {
                  <span
                    class="inline-block size-6 rounded-full border-2 border-white dark:border-neutral-800 text-[10px] font-bold flex items-center justify-center bg-neutral-800 text-neutral-100 dark:bg-neutral-200 dark:text-neutral-900"
                    [title]="ev.title"
                  >
                    {{ ev.title.charAt(0) }}
                  </span>
                }
              </div>
            }

            <!-- Bouton Primaire Calibré sur context.md section 5 -->
            <button
              type="button"
              class="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-900 text-neutral-100 dark:bg-neutral-700 dark:hover:bg-neutral-600 border border-neutral-700 dark:border-neutral-600 text-xs font-semibold transition-all shadow-xs active:scale-95"
            >
              Planifier / Lancer une séance
            </button>
          </div>
        </div>
      }

    </div>
  `
})
export class RevisionCalendarComponent implements OnInit {
  readonly currentDate = signal<Date>(new Date());
  readonly selectedDay = signal<CalendarDay | null>(null);

  // État par défaut propre à 0 (aucun événement fictif en dur)
  private readonly eventsDb: Record<string, CalendarEvent[]> = {};

  readonly currentMonthYearLabel = computed(() => {
    const d = this.currentDate();
    const formatter = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
    return formatter.format(d);
  });

  // Construction de la grille mensuelle (7 colonnes, rangées de semaines superposées)
  readonly calendarDays = computed(() => {
    const date = this.currentDate();
    const year = date.getFullYear();
    const month = date.getMonth();

    const todayStr = this.formatDateKey(new Date());

    // Premier jour du mois
    const firstDayOfMonth = new Date(year, month, 1);
    // Dernier jour du mois
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // En France, lundi = 0, dimanche = 6
    let startingDayOfWeek = firstDayOfMonth.getDay() - 1;
    if (startingDayOfWeek === -1) startingDayOfWeek = 6; // Dimanche devient 6

    const days: CalendarDay[] = [];

    // 1. Jours de la fin du mois précédent pour combler la première semaine
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      const dateStr = this.formatDateKey(d);
      const evts = this.eventsDb[dateStr] || [];
      days.push({
        date: d,
        dateStr,
        dayNumber: d.getDate(),
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isSelected: false,
        events: evts,
        totalQuestions: evts.reduce((sum, e) => sum + (e.questionsCount || 0), 0),
        totalMinutes: evts.reduce((sum, e) => sum + (e.durationMinutes || 0), 0)
      });
    }

    // 2. Jours du mois en cours
    const totalDaysInMonth = lastDayOfMonth.getDate();
    for (let dNum = 1; dNum <= totalDaysInMonth; dNum++) {
      const d = new Date(year, month, dNum);
      const dateStr = this.formatDateKey(d);
      const evts = this.eventsDb[dateStr] || [];
      const isToday = dateStr === todayStr;

      days.push({
        date: d,
        dateStr,
        dayNumber: dNum,
        isCurrentMonth: true,
        isToday,
        isSelected: false,
        events: evts,
        totalQuestions: evts.reduce((sum, e) => sum + (e.questionsCount || 0), 0),
        totalMinutes: evts.reduce((sum, e) => sum + (e.durationMinutes || 0), 0)
      });
    }

    // 3. Jours du mois suivant pour compléter la dernière semaine (grille multiple de 7)
    const remainingDays = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remainingDays; i++) {
      const d = new Date(year, month + 1, i);
      const dateStr = this.formatDateKey(d);
      const evts = this.eventsDb[dateStr] || [];
      days.push({
        date: d,
        dateStr,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isSelected: false,
        events: evts,
        totalQuestions: evts.reduce((sum, e) => sum + (e.questionsCount || 0), 0),
        totalMinutes: evts.reduce((sum, e) => sum + (e.durationMinutes || 0), 0)
      });
    }

    return days;
  });

  readonly monthQuestionsCount = computed(() => {
    return this.calendarDays()
      .filter(d => d.isCurrentMonth)
      .reduce((sum, d) => sum + d.totalQuestions, 0);
  });

  readonly monthFocusHours = computed(() => {
    const mins = this.calendarDays()
      .filter(d => d.isCurrentMonth)
      .reduce((sum, d) => sum + d.totalMinutes, 0);
    return (mins / 60).toFixed(1);
  });

  ngOnInit(): void {
    // Sélectionner par défaut le jour d'aujourd'hui
    const todayStr = this.formatDateKey(new Date());
    const found = this.calendarDays().find(d => d.dateStr === todayStr);
    if (found) {
      this.selectDay(found);
    }
  }

  previousMonth(): void {
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() - 1, 1));
  }

  nextMonth(): void {
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
  }

  goToToday(): void {
    const today = new Date();
    this.currentDate.set(new Date(today.getFullYear(), today.getMonth(), 1));
    const todayStr = this.formatDateKey(today);
    const found = this.calendarDays().find(d => d.dateStr === todayStr);
    if (found) {
      this.selectDay(found);
    }
  }

  selectDay(day: CalendarDay): void {
    this.selectedDay.set(day);
  }

  formatSelectedDate(date: Date): string {
    const formatter = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    return formatter.format(date);
  }

  private formatDateKey(d: Date): string {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
