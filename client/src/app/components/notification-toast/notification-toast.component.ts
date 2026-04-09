import { Component, input, output } from '@angular/core';
import { NotificationToast } from '@app/interfaces/notification.interface';

@Component({
    selector: 'app-notification-toast',
    imports: [],
    templateUrl: './notification-toast.component.html',
    styleUrl: './notification-toast.component.scss',
})
export class NotificationToastComponent {
    readonly notification = input.required<NotificationToast>();

    readonly onDismissal = output<void>();

    protected onOKClicked(): void {
        this.onDismissal.emit();
    }
}
