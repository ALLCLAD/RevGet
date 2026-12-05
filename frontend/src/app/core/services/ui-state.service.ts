import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class UiStateService {
  readonly isDarkMode = signal<boolean>(false);
  readonly isAuthDropdownOpen = signal<boolean>(false);
  readonly isSidebarCollapsed = signal<boolean>(false);
  readonly isMobileDrawerOpen = signal<boolean>(false);

  constructor() {
    // Initialise le thème sombre et la sidebar depuis localStorage
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('revget_theme');
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initialDark = savedTheme ? savedTheme === 'dark' : prefersDark;
      this.isDarkMode.set(initialDark);
      this.applyTheme(initialDark);

      const savedSidebar = localStorage.getItem('revget_sidebar_collapsed');
      if (savedSidebar !== null) {
        this.isSidebarCollapsed.set(savedSidebar === 'true');
      }
    }

    // Effet réactif pour synchroniser la classe 'dark' sur le document HTML
    effect(() => {
      const dark = this.isDarkMode();
      this.applyTheme(dark);
    });
  }

  toggleDarkMode(): void {
    this.isDarkMode.update(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('revget_theme', next ? 'dark' : 'light');
      }
      return next;
    });
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed.update(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('revget_sidebar_collapsed', String(next));
      }
      return next;
    });
  }

  toggleMobileDrawer(): void {
    this.isMobileDrawerOpen.update(prev => !prev);
  }

  closeMobileDrawer(): void {
    this.isMobileDrawerOpen.set(false);
  }

  openMobileDrawer(): void {
    this.isMobileDrawerOpen.set(true);
  }

  toggleAuthDropdown(): void {
    this.isAuthDropdownOpen.update(prev => !prev);
  }

  openAuthDropdown(scrollToTop: boolean = false): void {
    this.isAuthDropdownOpen.set(true);
    if (scrollToTop && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  closeAuthDropdown(): void {
    this.isAuthDropdownOpen.set(false);
  }

  private applyTheme(dark: boolean): void {
    if (typeof document !== 'undefined') {
      if (dark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  }
}
