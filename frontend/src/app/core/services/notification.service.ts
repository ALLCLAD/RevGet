import { Injectable, computed, signal } from '@angular/core';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string; // ISO date string for easy serialization
  isRead: boolean;
  linkUrl?: string;
  type: 'QUIZ_READY' | 'INFO' | 'ACHIEVEMENT';
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private readonly STORAGE_KEY = 'revget_notifications';

  readonly notifications = signal<AppNotification[]>(this.loadFromStorage());

  readonly unreadCount = computed(
    () => this.notifications().filter((n) => !n.isRead).length
  );

  private loadFromStorage(): AppNotification[] {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
    return [];
  }

  private saveToStorage(list: AppNotification[]): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage errors
    }
  }

  addNotification(data: {
    title: string;
    message: string;
    linkUrl?: string;
    type?: 'QUIZ_READY' | 'INFO' | 'ACHIEVEMENT';
  }): AppNotification {
    const newNotif: AppNotification = {
      id: 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      title: data.title,
      message: data.message,
      linkUrl: data.linkUrl,
      type: data.type || 'INFO',
      createdAt: new Date().toISOString(),
      isRead: false
    };

    this.notifications.update((list) => {
      const updated = [newNotif, ...list].slice(0, 50); // Garde les 50 plus récentes
      this.saveToStorage(updated);
      return updated;
    });

    return newNotif;
  }

  markAsRead(id: string): void {
    this.notifications.update((list) => {
      const updated = list.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      this.saveToStorage(updated);
      return updated;
    });
  }

  markAllAsRead(): void {
    this.notifications.update((list) => {
      const updated = list.map((n) => ({ ...n, isRead: true }));
      this.saveToStorage(updated);
      return updated;
    });
  }

  removeNotification(id: string): void {
    this.notifications.update((list) => {
      const updated = list.filter((n) => n.id !== id);
      this.saveToStorage(updated);
      return updated;
    });
  }

  clearAll(): void {
    this.notifications.set([]);
    this.saveToStorage([]);
  }
}
