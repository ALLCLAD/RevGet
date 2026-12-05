import {
  Component,
  OnInit,
  OnDestroy,
  signal,
  computed,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, Subscription, timer } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

interface ClockTick {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isHour: boolean;
  isCardinal: boolean; // 12, 3, 6, 9
}

interface ClockNumber {
  text: string;
  x: number;
  y: number;
}

@Component({
  selector: 'app-svg-clock-timer',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col items-center justify-between h-full w-full bg-white dark:bg-neutral-800 p-5 sm:p-6 rounded-3xl border border-neutral-300 dark:border-neutral-700 shadow-xs transition-colors">
      
      <!-- En-tête : Titre & Statut temps réel -->
      <div class="w-full flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-700">
        <div class="flex items-center gap-2">
          <span class="relative flex size-2.5">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-neutral-400 dark:bg-neutral-500 opacity-75"></span>
            <span class="relative inline-flex rounded-full size-2.5 bg-neutral-800 dark:bg-neutral-200"></span>
          </span>
          <span class="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
            Horloge Temps Réel
          </span>
        </div>

        <!-- Date du jour abrégée -->
        <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 capitalize">
          <svg class="size-3 text-neutral-500 dark:text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
          </svg>
          {{ shortDate() }}
        </span>
      </div>

      <!-- Corps : Cadran de montre à aiguilles (SVG) -->
      <div class="relative my-3 flex items-center justify-center">
        <svg
          class="size-56 sm:size-60 drop-shadow-md select-none"
          viewBox="0 0 200 200"
        >
          <defs>
            <!-- Dégradé subtil de fond du cadran officiel ScrewFast (neutral-200 en clair, neutral-800 en sombre) -->
            <radialGradient id="dialGradLight" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ffffff" />
              <stop offset="85%" stop-color="#f5f5f5" />
              <stop offset="100%" stop-color="#e5e5e5" />
            </radialGradient>
            <radialGradient id="dialGradDark" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#333333" />
              <stop offset="85%" stop-color="#262626" />
              <stop offset="100%" stop-color="#171717" />
            </radialGradient>

            <!-- Ombre portée pour les aiguilles -->
            <filter id="handShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0.5" dy="1.5" stdDeviation="1" flood-opacity="0.35" />
            </filter>
            <filter id="secondShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0.5" dy="1" stdDeviation="0.8" flood-color="#FF5A1F" flood-opacity="0.3" />
            </filter>
          </defs>

          <!-- Lunette extérieure (Bezel) -->
          <circle
            cx="100"
            cy="100"
            r="96"
            stroke="currentColor"
            class="text-neutral-300 dark:text-neutral-700"
            stroke-width="3"
            fill="transparent"
          />

          <!-- Fond du cadran -->
          <circle
            cx="100"
            cy="100"
            r="94"
            class="fill-[url(#dialGradLight)] dark:fill-[url(#dialGradDark)]"
          />

          <!-- Anneau intérieur fin -->
          <circle
            cx="100"
            cy="100"
            r="90"
            stroke="currentColor"
            class="text-neutral-300/60 dark:text-neutral-800/60"
            stroke-width="1"
            fill="transparent"
          />

          <!-- 60 Graduations (Ticks des minutes & heures) -->
          <g>
            @for (tick of ticks; track $index) {
              <line
                [attr.x1]="tick.x1"
                [attr.y1]="tick.y1"
                [attr.x2]="tick.x2"
                [attr.y2]="tick.y2"
                stroke="currentColor"
                [attr.stroke-width]="tick.isCardinal ? 2.5 : (tick.isHour ? 1.8 : 0.8)"
                stroke-linecap="round"
                class="transition-colors"
                [class.text-neutral-950]="tick.isCardinal"
                [class.dark:text-white]="tick.isCardinal"
                [class.text-neutral-700]="tick.isHour && !tick.isCardinal"
                [class.dark:text-neutral-300]="tick.isHour && !tick.isCardinal"
                [class.text-neutral-300]="!tick.isHour"
                [class.dark:text-neutral-700]="!tick.isHour"
              />
            }
          </g>

          <!-- Chiffres cardinaux (12, 3, 6, 9) -->
          @for (num of clockNumbers; track num.text) {
            <text
              [attr.x]="num.x"
              [attr.y]="num.y"
              text-anchor="middle"
              dominant-baseline="central"
              class="text-[11px] font-black font-mono tracking-tight fill-neutral-800 dark:fill-neutral-200 select-none"
            >
              {{ num.text }}
            </text>
          }

          <!-- Inscriptions emblématiques au cadran (Style montre horlogère) -->
          <text
            x="100"
            y="65"
            text-anchor="middle"
            class="text-[8px] font-extrabold uppercase tracking-[0.25em] fill-neutral-400 dark:fill-neutral-500 select-none"
          >
            REVGET
          </text>
          <text
            x="100"
            y="136"
            text-anchor="middle"
            class="text-[6.5px] font-semibold tracking-wider fill-neutral-400 dark:fill-neutral-500 select-none uppercase"
          >
            Temps Réel
          </text>

          <!-- Guichet de Date à 3 heures (style montre automatique de luxe) -->
          <g transform="translate(136, 92)">
            <rect
              x="0"
              y="0"
              width="20"
              height="16"
              rx="3"
              class="fill-white dark:fill-neutral-900 stroke-neutral-200 dark:stroke-neutral-700"
              stroke-width="1"
            />
            <text
              x="10"
              y="9.5"
              text-anchor="middle"
              dominant-baseline="central"
              class="text-[9px] font-black font-mono fill-neutral-900 dark:fill-neutral-100"
            >
              {{ dayOfMonth() }}
            </text>
          </g>

          <!-- 1. AIGUILLE DES HEURES (Brushed dark/light, pivot au centre 100,100) -->
          <g
            [attr.transform]="'rotate(' + hourAngle() + ' 100 100)'"
            filter="url(#handShadow)"
          >
            <!-- Corps de l'aiguille des heures -->
            <path
              d="M 97.5 106 L 98.2 60 L 100 52 L 101.8 60 L 102.5 106 Z"
              class="fill-neutral-800 dark:fill-neutral-100"
            />
            <!-- Insert lumineux intérieur -->
            <line
              x1="100"
              y1="98"
              x2="100"
              y2="64"
              stroke="currentColor"
              class="text-neutral-400 dark:text-neutral-500"
              stroke-width="1.2"
              stroke-linecap="round"
            />
          </g>

          <!-- 2. AIGUILLE DES MINUTES (Plus longue et fine) -->
          <g
            [attr.transform]="'rotate(' + minuteAngle() + ' 100 100)'"
            filter="url(#handShadow)"
          >
            <!-- Corps de l'aiguille des minutes -->
            <path
              d="M 98 108 L 98.8 44 L 100 34 L 101.2 44 L 102 108 Z"
              class="fill-neutral-700 dark:fill-neutral-200"
            />
            <!-- Insert lumineux intérieur -->
            <line
              x1="100"
              y1="100"
              x2="100"
              y2="46"
              stroke="currentColor"
              class="text-neutral-400 dark:text-neutral-500"
              stroke-width="1"
              stroke-linecap="round"
            />
          </g>

          <!-- 3. TROTTEUSE DES SECONDES (Orange chirurgical #FF5A1F, trotte chaque seconde en direct) -->
          <g
            [attr.transform]="'rotate(' + secondAngle() + ' 100 100)'"
            filter="url(#secondShadow)"
          >
            <!-- Tige fine des secondes -->
            <line
              x1="100"
              y1="118"
              x2="100"
              y2="24"
              stroke="#FF5A1F"
              stroke-width="1.4"
              stroke-linecap="round"
            />
            <!-- Contrepoids circulaire arrière -->
            <circle
              cx="100"
              cy="110"
              r="3.5"
              fill="#FF5A1F"
            />
            <circle
              cx="100"
              cy="110"
              r="1.5"
              class="fill-white dark:fill-neutral-800"
            />
          </g>

          <!-- Rivet central (Capuchon de fixation des aiguilles) -->
          <circle
            cx="100"
            cy="100"
            r="4.5"
            class="fill-neutral-800 dark:fill-neutral-200"
          />
          <circle
            cx="100"
            cy="100"
            r="2"
            class="fill-white dark:fill-neutral-800"
          />
        </svg>
      </div>

      <!-- Pied : Affichage numérique précis HH:MM:SS & Date textuelle (Deux-points en gris neutre) -->
      <div class="w-full text-center pt-2 border-t border-neutral-200 dark:border-neutral-700">
        <div class="flex items-center justify-center gap-1.5 text-2xl sm:text-3xl font-black font-mono tracking-wider tabular-nums text-neutral-800 dark:text-neutral-200">
          <span>{{ digitalHours() }}</span>
          <span class="text-neutral-400 dark:text-neutral-500 animate-pulse">:</span>
          <span>{{ digitalMinutes() }}</span>
          <span class="text-neutral-400 dark:text-neutral-500 animate-pulse">:</span>
          <span>{{ digitalSeconds() }}</span>
        </div>

        <p class="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 capitalize mt-0.5">
          {{ fullDate() }}
        </p>
      </div>

    </div>
  `
})
export class SvgClockTimerComponent implements OnInit, OnDestroy {
  // Signaux réactifs pour les angles des aiguilles
  readonly hourAngle = signal<number>(0);
  readonly minuteAngle = signal<number>(0);
  readonly secondAngle = signal<number>(0);

  // Signaux pour l'affichage numérique précis
  readonly digitalHours = signal<string>('00');
  readonly digitalMinutes = signal<string>('00');
  readonly digitalSeconds = signal<string>('00');
  readonly shortDate = signal<string>('');
  readonly fullDate = signal<string>('');
  readonly dayOfMonth = signal<number>(1);

  // Graduations précalculées du cadran
  readonly ticks: ClockTick[] = this.buildTicks();
  readonly clockNumbers: ClockNumber[] = [
    { text: '12', x: 100, y: 22 },
    { text: '3', x: 178, y: 100 },
    { text: '6', x: 100, y: 178 },
    { text: '9', x: 22, y: 100 }
  ];

  private readonly destroy$ = new Subject<void>();
  private clockSub?: Subscription;

  ngOnInit(): void {
    this.updateClock();

    // Mise à jour chaque seconde via RxJS timer
    this.clockSub = timer(0, 1000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.updateClock());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.clockSub?.unsubscribe();
  }

  private updateClock(): void {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const s = now.getSeconds();

    // Calcul des angles géométriques (en degrés)
    // Seconde : 360° / 60 = 6° par seconde
    const secAngle = s * 6;

    // Minute : 360° / 60 = 6° par minute + fraction de seconde
    const minAngle = (m + s / 60) * 6;

    // Heure : 360° / 12 = 30° par heure + fraction de minute + fraction de seconde
    const hrAngle = ((h % 12) + m / 60 + s / 3600) * 30;

    this.secondAngle.set(+secAngle.toFixed(2));
    this.minuteAngle.set(+minAngle.toFixed(2));
    this.hourAngle.set(+hrAngle.toFixed(2));

    // Affichage digital numérique
    this.digitalHours.set(h.toString().padStart(2, '0'));
    this.digitalMinutes.set(m.toString().padStart(2, '0'));
    this.digitalSeconds.set(s.toString().padStart(2, '0'));
    this.dayOfMonth.set(now.getDate());

    // Date abrégée pour le badge en-tête (ex: "Mar. 17 Nov.")
    const shortFormatter = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
    this.shortDate.set(shortFormatter.format(now));

    // Date complète pour le pied (ex: "Mardi 17 Novembre 2026")
    const fullFormatter = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    this.fullDate.set(fullFormatter.format(now));
  }

  // Génération géométrique des 60 graduations radiales
  private buildTicks(): ClockTick[] {
    const ticks: ClockTick[] = [];
    const cx = 100;
    const cy = 100;
    const outerR = 90;

    for (let i = 0; i < 60; i++) {
      const isCardinal = i === 0 || i === 15 || i === 30 || i === 45; // 12, 3, 6, 9
      const isHour = i % 5 === 0;

      // Sauter les positions exactes des chiffres cardinaux pour ne pas les chevaucher
      if (isCardinal) {
        continue;
      }

      const innerR = isHour ? 80 : 85;
      const angleDeg = i * 6 - 90; // Démarre à midi (-90°)
      const angleRad = (angleDeg * Math.PI) / 180;

      ticks.push({
        x1: +(cx + innerR * Math.cos(angleRad)).toFixed(2),
        y1: +(cy + innerR * Math.sin(angleRad)).toFixed(2),
        x2: +(cx + outerR * Math.cos(angleRad)).toFixed(2),
        y2: +(cy + outerR * Math.sin(angleRad)).toFixed(2),
        isHour,
        isCardinal
      });
    }

    return ticks;
  }
}
