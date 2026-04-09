export type NotificationLevel = 'info' | 'error';

export interface NotificationData {
    title: string;
    description?: string;
    level?: NotificationLevel;
    dismissable?: boolean;
    durationMs?: number;
}

export interface NotificationToast {
    id: string;
    title: string;
    description?: string;
    level: NotificationLevel;
    dismissable: boolean;
    durationMs: number;
    isLeaving: boolean;
}

export interface NotificationHandle {
    id: string;
    dismiss: () => void;
    afterDismissed: Promise<void>;
}
