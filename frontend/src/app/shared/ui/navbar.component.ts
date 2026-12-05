import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="sticky top-0 z-50 flex flex-wrap sm:justify-start sm:flex-nowrap w-full bg-neutral-900/90 backdrop-blur-md border-b border-neutral-800 text-sm py-3 px-4 sm:px-6 lg:px-8">
      <nav class="max-w-7xl w-full mx-auto flex items-center justify-between">
        <!-- Logo -->
        <a routerLink="/dashboard" class="flex items-center gap-2.5 text-xl font-bold text-white tracking-tight">
          <img src="icon.svg" alt="Revget Logo" class="w-8 h-8 rounded-lg shadow-sm" />
          <span>REV<span class="text-[#FF5A1F]">GET</span></span>
        </a>

        <!-- Liens & Actions -->
        <div class="flex items-center gap-3">
          @if (authService.currentUser(); as user) {
            <!-- Bouton Backoffice si Admin -->
            @if (authService.isAdmin()) {
              <a
                routerLink="/admin"
                routerLinkActive="bg-neutral-800 text-white border-neutral-700"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-neutral-700 bg-neutral-800 text-neutral-200 hover:bg-neutral-700 transition-all shadow-xs"
              >
                <svg class="size-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
                <span>Backoffice</span>
              </a>
            }

            <!-- Profil utilisateur / XP -->
            <div class="hidden sm:flex items-center gap-2 px-3 py-1 bg-neutral-800 border border-neutral-700/80 rounded-full text-xs text-neutral-300">
              <span class="inline-block w-2 h-2 rounded-full bg-neutral-100 animate-pulse"></span>
              <span class="font-medium">Niv. {{ user.currentLevel }}</span>
              <span class="text-neutral-500">|</span>
              <span class="text-neutral-300 font-semibold">{{ user.xpTotal }} XP</span>
            </div>

            <!-- Avatar & Nom -->
            <div class="flex items-center gap-2">
              @if (user.avatarUrl) {
                <img
                  [src]="user.avatarUrl"
                  [alt]="user.fullName"
                  class="w-8 h-8 rounded-full border border-neutral-700 object-cover"
                />
              } @else {
                <div class="w-8 h-8 rounded-full bg-neutral-800 border border-neutral-700 text-white flex items-center justify-center font-bold text-xs">
                  {{ user.fullName ? user.fullName[0].toUpperCase() : 'U' }}
                </div>
              }
              <span class="hidden md:inline-block text-xs font-medium text-neutral-200">
                {{ user.fullName }}
              </span>
            </div>

            <!-- Bouton Déconnexion -->
            <button
              type="button"
              (click)="authService.logout()"
              class="inline-flex items-center justify-center p-2 text-xs font-medium rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition"
              title="Se déconnecter"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          } @else {
            <a
              routerLink="/login"
              class="inline-flex items-center justify-center px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-neutral-100 text-neutral-900 hover:bg-neutral-200 transition"
            >
              Connexion
            </a>
          }
        </div>
      </nav>
    </header>
  `
})
export class NavbarComponent {
  readonly authService = inject(AuthService);
}
