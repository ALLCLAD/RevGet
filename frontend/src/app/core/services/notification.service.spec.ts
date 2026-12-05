import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NotificationService } from './notification.service';
import { BackgroundGenerationService } from './background-generation.service';

describe('NotificationService & BackgroundGenerationService', () => {
  let notificationService: NotificationService;
  let bgService: BackgroundGenerationService;

  beforeEach(() => {
    localStorage.clear();
    notificationService = new NotificationService();
    bgService = new BackgroundGenerationService();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should initialize with empty notifications', () => {
    notificationService.clearAll();
    expect(notificationService.notifications().length).toBe(0);
    expect(notificationService.unreadCount()).toBe(0);
  });

  it('should add a notification and update unread count', () => {
    notificationService.clearAll();
    const notif = notificationService.addNotification({
      title: 'Entraînement prêt',
      message: 'Entraînement prêt : Droit Constitutionnel (30 QCMs)',
      linkUrl: '/courses/doc-123/preview',
      type: 'QUIZ_READY'
    });

    expect(notificationService.notifications().length).toBe(1);
    expect(notificationService.unreadCount()).toBe(1);
    expect(notif.isRead).toBe(false);
  });

  it('should mark single notification as read', () => {
    notificationService.clearAll();
    const notif = notificationService.addNotification({
      title: 'Test',
      message: 'Message test'
    });

    notificationService.markAsRead(notif.id);
    expect(notificationService.unreadCount()).toBe(0);
  });

  it('should mark all notifications as read', () => {
    notificationService.clearAll();
    notificationService.addNotification({ title: 'Notif 1', message: 'M1' });
    notificationService.addNotification({ title: 'Notif 2', message: 'M2' });

    expect(notificationService.unreadCount()).toBe(2);
    notificationService.markAllAsRead();
    expect(notificationService.unreadCount()).toBe(0);
  });

  it('should track background generation state', () => {
    const docId = 'doc-xyz-456';
    expect(bgService.wasContinuedInBackground(docId)).toBe(false);
    expect(bgService.isGenerating(docId)).toBe(false);

    bgService.markContinuedInBackground(docId, 'Biochimie', 50);
    expect(bgService.wasContinuedInBackground(docId)).toBe(true);
    expect(bgService.isGenerating(docId)).toBe(true);
    expect(bgService.activeGenerations().length).toBe(1);

    bgService.unmarkContinuedInBackground(docId);
    expect(bgService.wasContinuedInBackground(docId)).toBe(false);
    expect(bgService.isGenerating(docId)).toBe(true);

    bgService.finishGeneration(docId);
    expect(bgService.wasContinuedInBackground(docId)).toBe(false);
    expect(bgService.isGenerating(docId)).toBe(false);
    expect(bgService.activeGenerations().length).toBe(0);
  });
});
