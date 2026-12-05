import {
  Component,
  OnInit,
  signal,
  computed,
  inject,
  DestroyRef,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';

export type ClockWidgetMode = 'clock' | 'focus';

@Component({
  selector: 'app-analog-clock',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analog-clock.component.html',
  styleUrl: './analog-clock.component.scss'
})
export class AnalogClockComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  // 1. Architecture du Widget : mode horloge ou focus
  readonly mode = signal<ClockWidgetMode>('clock');

  // 60 graduations générées procéduralement
  readonly ticks: number[] = Array.from({ length: 60 }, (_, i) => i);

  // Angles des aiguilles
  readonly hourAngle = signal<number>(0);
  readonly minuteAngle = signal<number>(0);
  readonly secondAngle = signal<number>(0);

  // Trotteuse monotone (incrémentée de +6° sans modulo 360 pour éviter le bug de retour arrière)
  private cumulativeSecondDegrees = 0;
  private clockInterval: any = null;

  // Affichage digital en mode 'clock'
  readonly digitalTime = signal<string>('00:00:00');
  readonly shortDate = signal<string>('');

  // 4. Mode Focus (Pomodoro)
  readonly focusDurations = [15, 25, 45]; // minutes
  readonly selectedFocusDuration = signal<number>(25);
  readonly focusRemainingSeconds = signal<number>(25 * 60);
  readonly focusIsRunning = signal<boolean>(false);
  private focusInterval: any = null;

  // Circonférence pour r=97 : 2 * π * 97 ≈ 609.47
  readonly circumference = 2 * Math.PI * 97;

  // Anneau focus dégressif
  readonly focusDashoffset = computed<number>(() => {
    const total = this.selectedFocusDuration() * 60;
    const remaining = this.focusRemainingSeconds();
    if (total <= 0) return 0;
    const progress = remaining / total; // de 1.0 (plein) à 0.0 (vide)
    return this.circumference * (1 - progress);
  });

  // Affichage compte à rebours MM:SS
  readonly focusFormattedTime = computed<string>(() => {
    const totalSec = this.focusRemainingSeconds();
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  ngOnInit(): void {
    this.initClock();

    this.destroyRef.onDestroy(() => {
      this.clearAllTimers();
    });
  }

  setMode(newMode: ClockWidgetMode): void {
    this.mode.set(newMode);
  }

  private initClock(): void {
    const now = new Date();
    const initialSeconds = now.getSeconds();
    this.cumulativeSecondDegrees = initialSeconds * 6;
    this.secondAngle.set(this.cumulativeSecondDegrees);

    this.updateClockAngles(now);

    this.clockInterval = setInterval(() => {
      const d = new Date();
      // Incrément monotone strict (+6° par seconde)
      this.cumulativeSecondDegrees += 6;
      this.secondAngle.set(this.cumulativeSecondDegrees);
      this.updateClockAngles(d);
    }, 1000);
  }

  private updateClockAngles(d: Date): void {
    const s = d.getSeconds();
    const m = d.getMinutes() + s / 60;
    const h = (d.getHours() % 12) + m / 60;

    this.minuteAngle.set(m * 6);
    this.hourAngle.set(h * 30);

    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    this.digitalTime.set(`${hh}:${mm}:${ss}`);

    const dateFormatted = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    }).format(d);
    this.shortDate.set(dateFormatted.charAt(0).toUpperCase() + dateFormatted.slice(1));
  }

  // Contrôles du mode Focus
  selectFocusDuration(minutes: number): void {
    if (this.focusIsRunning()) {
      this.pauseFocus();
    }
    this.selectedFocusDuration.set(minutes);
    this.focusRemainingSeconds.set(minutes * 60);
  }

  toggleFocusTimer(): void {
    if (this.focusIsRunning()) {
      this.pauseFocus();
    } else {
      this.startFocus();
    }
  }

  private startFocus(): void {
    this.focusIsRunning.set(true);
    this.focusInterval = setInterval(() => {
      const remaining = this.focusRemainingSeconds();
      if (remaining > 0) {
        this.focusRemainingSeconds.set(remaining - 1);
      } else {
        this.pauseFocus();
      }
    }, 1000);
  }

  private pauseFocus(): void {
    this.focusIsRunning.set(false);
    if (this.focusInterval) {
      clearInterval(this.focusInterval);
      this.focusInterval = null;
    }
  }

  resetFocus(): void {
    this.pauseFocus();
    this.focusRemainingSeconds.set(this.selectedFocusDuration() * 60);
  }

  private clearAllTimers(): void {
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
    if (this.focusInterval) {
      clearInterval(this.focusInterval);
      this.focusInterval = null;
    }
  }
}
