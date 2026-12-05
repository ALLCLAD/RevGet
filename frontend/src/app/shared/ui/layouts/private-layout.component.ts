import { Component, HostListener, inject, signal } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { UiStateService } from '../../../core/services/ui-state.service';
import { NotificationService, AppNotification } from '../../../core/services/notification.service';
import { BrandLogoComponent } from '../brand-logo.component';

@Component({
  selector: 'app-private-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandLogoComponent],
  templateUrl: './private-layout.component.html',
  styleUrl: './private-layout.component.scss'
})
export class PrivateLayoutComponent {
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);
  readonly uiState = inject(UiStateService);
  readonly notificationService = inject(NotificationService);
  readonly user = this.authService.currentUser;

  // Sidebar dépliable / repliable (ouverte par défaut pour afficher les libellés)
  readonly isSidebarCollapsed = signal<boolean>(false);

  // Menu déroulant des notifications
  readonly isNotificationMenuOpen = signal<boolean>(false);

  isAdminSectionActive(): boolean {
    return this.router.url.startsWith('/admin');
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed.update((v) => !v);
  }

  toggleNotificationMenu(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.isNotificationMenuOpen.update((v) => !v);
  }

  closeNotificationMenu(): void {
    this.isNotificationMenuOpen.set(false);
  }

  markAllNotificationsRead(): void {
    this.notificationService.markAllAsRead();
  }

  openNotification(notif: AppNotification): void {
    this.notificationService.markAsRead(notif.id);
    this.isNotificationMenuOpen.set(false);
    if (notif.linkUrl) {
      this.router.navigateByUrl(notif.linkUrl);
    }
  }

  formatTimeAgo(isoString: string): string {
    if (!isoString) return '';
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const diffSec = Math.floor(diffMs / 1000);
      if (diffSec < 60) return "À l'instant";
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `Il y a ${diffMin} min`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `Il y a ${diffHours} h`;
      const diffDays = Math.floor(diffHours / 24);
      return `Il y a ${diffDays} j`;
    } catch {
      return '';
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('#notification-dropdown-wrapper')) {
      this.closeNotificationMenu();
    }
  }
}
