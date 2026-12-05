import { Component, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface MiniCalendarCell {
  date: Date;
  dateStr: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPlanned: boolean;
  isExamDay: boolean;
  examLabel?: string;
}

export interface AcademicSeason {
  id: 'HIVER' | 'PRINTEMPS' | 'ETE' | 'AUTOMNE';
  label: string;
  badge: string;
  desc: string;
}

@Component({
  selector: 'app-mini-calendar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mini-calendar.component.html',
  styleUrl: './mini-calendar.component.scss'
})
export class MiniCalendarComponent {
  readonly currentDate = signal<Date>(new Date());
  readonly dayHeaders = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  // Jours de révision planifiés (format YYYY-MM-DD)
  readonly plannedDates = signal<string[]>(this.loadPlannedDates());

  // Dates d'examens officiels ("Jour J")
  readonly examDates = signal<{ dateStr: string; label: string }[]>(this.loadExamDates());

  // Modal d'ajout de date / Jour J
  readonly isAddModalOpen = signal<boolean>(false);
  readonly selectedDateStr = signal<string>('');
  readonly newEntryType = signal<'REVISION' | 'EXAM'>('EXAM');
  readonly newEntryLabel = signal<string>('Examen Partiel');

  // Détection de la saison académique
  readonly currentSeason = computed<AcademicSeason>(() => {
    const month = this.currentDate().getMonth(); // 0-11
    if (month === 11 || month === 0 || month === 1) {
      return { id: 'HIVER', label: 'Hiver', badge: 'Session Partiels', desc: 'Période clé de révisions intensives' };
    } else if (month >= 2 && month <= 4) {
      return { id: 'PRINTEMPS', label: 'Printemps', badge: 'Semestre 2', desc: 'Consolidation des acquis' };
    } else if (month >= 5 && month <= 7) {
      return { id: 'ETE', label: 'Été', badge: 'Rattrapages & Stages', desc: 'Remise à niveau estivale' };
    } else {
      return { id: 'AUTOMNE', label: 'Automne', badge: 'Rentrée Universitaire', desc: 'Installation du rythme de travail' };
    }
  });

  // Libellé en-tête minimal ex: "Novembre 2026"
  readonly monthYearLabel = computed(() => {
    const d = this.currentDate();
    const formatted = new Intl.DateTimeFormat('fr-FR', {
      month: 'long',
      year: 'numeric'
    }).format(d);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  });

  // Prochain examen le plus proche (pour affichage dynamique du compte à rebours Jour J)
  readonly nextExam = computed<{ label: string; daysLeft: number; dateStr: string } | null>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sortedExams = [...this.examDates()]
      .map(e => {
        const d = new Date(e.dateStr);
        d.setHours(0, 0, 0, 0);
        const diffMs = d.getTime() - today.getTime();
        const daysLeft = Math.round(diffMs / (1000 * 60 * 60 * 24));
        return { label: e.label, daysLeft, dateStr: e.dateStr };
      })
      .filter(e => e.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    return sortedExams.length > 0 ? sortedExams[0] : null;
  });

  readonly cells = computed<MiniCalendarCell[]>(() => {
    const date = this.currentDate();
    const year = date.getFullYear();
    const month = date.getMonth();

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const examMap = new Map<string, string>();
    this.examDates().forEach(e => examMap.set(e.dateStr, e.label));

    // Premier jour du mois
    const firstDay = new Date(year, month, 1);
    let startDayOfWeek = firstDay.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const result: MiniCalendarCell[] = [];

    // Jours du mois précédent
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const cellDate = new Date(year, month - 1, d);
      const dateStr = `${cellDate.getFullYear()}-${String(cellDate.getMonth() + 1).padStart(2, '0')}-${String(cellDate.getDate()).padStart(2, '0')}`;
      result.push({
        date: cellDate,
        dateStr,
        dayNumber: d,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isPlanned: this.plannedDates().includes(dateStr),
        isExamDay: examMap.has(dateStr),
        examLabel: examMap.get(dateStr)
      });
    }

    // Jours du mois en cours
    for (let d = 1; d <= daysInMonth; d++) {
      const cellDate = new Date(year, month, d);
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      result.push({
        date: cellDate,
        dateStr,
        dayNumber: d,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        isPlanned: this.plannedDates().includes(dateStr),
        isExamDay: examMap.has(dateStr),
        examLabel: examMap.get(dateStr)
      });
    }

    // Compléter la dernière semaine
    const remaining = (7 - (result.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const cellDate = new Date(year, month + 1, d);
      const dateStr = `${cellDate.getFullYear()}-${String(cellDate.getMonth() + 1).padStart(2, '0')}-${String(cellDate.getDate()).padStart(2, '0')}`;
      result.push({
        date: cellDate,
        dateStr,
        dayNumber: d,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isPlanned: this.plannedDates().includes(dateStr),
        isExamDay: examMap.has(dateStr),
        examLabel: examMap.get(dateStr)
      });
    }

    return result;
  });

  prevMonth(): void {
    const d = this.currentDate();
    this.currentDate.set(new Date(d.getFullYear(), d.getMonth() - 1, 1));
  }

  nextMonth(): void {
    const d = this.currentDate();
    this.currentDate.set(new Date(d.getFullYear(), d.getMonth() + 1, 1));
  }

  onCellClick(cell: MiniCalendarCell): void {
    this.selectedDateStr.set(cell.dateStr);
    this.isAddModalOpen.set(true);
  }

  openAddModal(): void {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    this.selectedDateStr.set(todayStr);
    this.isAddModalOpen.set(true);
  }

  closeAddModal(): void {
    this.isAddModalOpen.set(false);
  }

  saveEntry(): void {
    const dateStr = this.selectedDateStr();
    if (!dateStr) return;

    if (this.newEntryType() === 'EXAM') {
      const current = this.examDates().filter(e => e.dateStr !== dateStr);
      current.push({ dateStr, label: this.newEntryLabel().trim() || 'Jour J Partiel' });
      this.examDates.set(current);
      this.persistExamDates(current);
    } else {
      const current = [...this.plannedDates()];
      if (!current.includes(dateStr)) {
        current.push(dateStr);
        this.plannedDates.set(current);
        this.persistPlannedDates(current);
      }
    }

    this.closeAddModal();
  }

  removeExam(dateStr: string, event: Event): void {
    event.stopPropagation();
    const updated = this.examDates().filter(e => e.dateStr !== dateStr);
    this.examDates.set(updated);
    this.persistExamDates(updated);
  }

  private loadExamDates(): { dateStr: string; label: string }[] {
    try {
      const saved = localStorage.getItem('revget_exam_dates');
      if (saved) return JSON.parse(saved);
    } catch {}

    // Par défaut, positionne un examen dans 14 jours pour que l'étudiant ait un repère visuel concret
    const future = new Date();
    future.setDate(future.getDate() + 14);
    const dateStr = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`;
    return [{ dateStr, label: 'Session Partiels' }];
  }

  private persistExamDates(dates: { dateStr: string; label: string }[]): void {
    try {
      localStorage.setItem('revget_exam_dates', JSON.stringify(dates));
    } catch {}
  }

  private loadPlannedDates(): string[] {
    try {
      const saved = localStorage.getItem('revget_planned_dates');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  }

  private persistPlannedDates(dates: string[]): void {
    try {
      localStorage.setItem('revget_planned_dates', JSON.stringify(dates));
    } catch {}
  }
}
