import { Component, input, output } from '@angular/core';
import { NotificationToastComponent } from '@app/components/notification-toast/notification-toast.component';
import { NotificationToast } from '@app/interfaces/notification.interface';

@Component({
    selector: 'app-notification-viewport',
    imports: [NotificationToastComponent],
    templateUrl: './notification-viewport.component.html',
    styleUrl: './notification-viewport.component.scss',
})
export class NotificationViewportComponent {
    readonly notifications = input<NotificationToast[]>([]);
    readonly dismiss = output<string>();

    protected onDismiss(id: string): void {
        this.dismiss.emit(id);
    }
}
