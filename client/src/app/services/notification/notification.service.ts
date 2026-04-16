import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentRef, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { ComponentPortal } from '@angular/cdk/portal';
import { NotificationViewportComponent } from '@app/components/notification-viewport/notification-viewport.component';
import {
    DEFAULT_MAX_VISIBLE_NOTIFICATIONS,
    DEFAULT_NOTIFICATION_DURATION_MS,
    NOTIFICATION_EXIT_ANIMATION_MS,
} from '@app/constants/notification.constants';
import { NotificationData, NotificationToast, NotificationHandle } from '@app/interfaces/notification.interface';

// AI Declaration: Part of the state management for the notification system was suggested by AI

@Injectable({
    providedIn: 'root',
})
export class NotificationService {
    private readonly overlayService = inject(Overlay);
    private readonly destroyRef = inject(DestroyRef);

    private readonly notifications = signal<NotificationToast[]>([]);
    private readonly dismissalTimers = new Map<string, ReturnType<typeof setTimeout>>();
    private readonly exitAnimationTimers = new Map<string, ReturnType<typeof setTimeout>>();
    private readonly dismissalResolvers = new Map<string, () => void>();

    private overlayRef: OverlayRef | null = null;
    private viewportRef: ComponentRef<NotificationViewportComponent> | null = null;

    constructor() {
        effect(() => {
            const currentNotifications = this.notifications();
            this.viewportRef?.setInput('notifications', currentNotifications);
        });

        this.destroyRef.onDestroy(() => {
            this.dismissAll();
            this.overlayRef?.dispose();
            this.overlayRef = null;
            this.viewportRef = null;
        });
    }

    showIfUnique(options: NotificationData): NotificationHandle | null {
        if (options.description === this.notifications().at(-1)?.description) return null;

        return this.show(options);
    }

    show(options: NotificationData): NotificationHandle {
        this.ensureViewportAttached();

        const notification = this.createNotification(options);
        const afterDismissed = new Promise<void>((resolve) => {
            this.dismissalResolvers.set(notification.id, resolve);
        });

        // AI Declaration: This method to splice the overflowing notifications was suggested by AI
        this.notifications.update((currentNotifications) => {
            const nextNotifications = [...currentNotifications, notification];
            const hasOverflow = nextNotifications.length > DEFAULT_MAX_VISIBLE_NOTIFICATIONS;

            if (!hasOverflow) {
                return nextNotifications;
            }

            const oldestNotification = nextNotifications[0];
            const remainingNotifications = nextNotifications.slice(1);

            this.clearNotificationTimers(oldestNotification.id);
            this.resolveNotificationDismissal(oldestNotification.id);
            return remainingNotifications;
        });

        if (notification.durationMs > 0) {
            const timeoutId = setTimeout(() => {
                this.dismiss(notification.id);
            }, notification.durationMs);

            this.dismissalTimers.set(notification.id, timeoutId);
        }

        return {
            id: notification.id,
            dismiss: () => this.dismiss(notification.id),
            afterDismissed,
        };
    }

    dismiss(id: string): void {
        const existingNotification = this.notifications().find((notification) => notification.id === id);
        if (!existingNotification || existingNotification.isLeaving) {
            return;
        }

        this.clearNotificationTimers(id);
        this.notifications.update((currentNotifications) =>
            currentNotifications.map((notification) => {
                if (notification.id !== id) {
                    return notification;
                }

                return {
                    ...notification,
                    isLeaving: true,
                };
            }),
        );

        const timeoutId = setTimeout(() => {
            this.finalizeDismiss(id);
        }, NOTIFICATION_EXIT_ANIMATION_MS);

        this.exitAnimationTimers.set(id, timeoutId);
    }

    dismissLatest(): void {
        const latestId = this.notifications().at(-1)?.id;

        if (latestId) this.dismiss(latestId);
    }

    dismissAll(): void {
        const currentIds = this.notifications().map((notification) => notification.id);
        this.notifications.set([]);

        currentIds.forEach((id) => {
            this.clearNotificationTimers(id);
            this.resolveNotificationDismissal(id);
        });
    }

    private createNotification(options: NotificationData): NotificationToast {
        return {
            id: crypto.randomUUID(),
            title: options.title,
            description: options.description,
            level: options.level ?? 'info',
            dismissable: options.dismissable ?? false,
            durationMs: options.durationMs ?? DEFAULT_NOTIFICATION_DURATION_MS,
            isLeaving: false,
        };
    }

    // AI Declaration: This method was generated by AI to setup the CDK Overlay
    private ensureViewportAttached(): void {
        if (this.viewportRef) {
            return;
        }

        const positionStrategy = this.overlayService.position().global().top('0.5rem').centerHorizontally();

        this.overlayRef = this.overlayService.create({
            hasBackdrop: false,
            positionStrategy,
            disposeOnNavigation: true,
            panelClass: 'notification-overlay-panel',
        });

        this.viewportRef = this.overlayRef.attach(new ComponentPortal(NotificationViewportComponent));
        this.viewportRef.instance.dismiss.subscribe((id: string) => this.dismiss(id));
        this.viewportRef.setInput('notifications', this.notifications());
    }

    private finalizeDismiss(id: string): void {
        this.notifications.update((currentNotifications) => currentNotifications.filter((notification) => notification.id !== id));
        this.clearNotificationTimers(id);
        this.resolveNotificationDismissal(id);
    }

    private clearNotificationTimers(id: string): void {
        const timeoutId = this.dismissalTimers.get(id);
        if (timeoutId) {
            clearTimeout(timeoutId);
            this.dismissalTimers.delete(id);
        }

        const exitTimeoutId = this.exitAnimationTimers.get(id);
        if (exitTimeoutId) {
            clearTimeout(exitTimeoutId);
            this.exitAnimationTimers.delete(id);
        }
    }

    private resolveNotificationDismissal(id: string): void {
        const resolveDismissal = this.dismissalResolvers.get(id);
        if (resolveDismissal) {
            resolveDismissal();
            this.dismissalResolvers.delete(id);
        }
    }
}
