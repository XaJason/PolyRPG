import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-confirmation-modal',
    templateUrl: './confirmation-modal.component.html',
    styleUrl: './confirmation-modal.component.scss',
    imports: [MatIconModule],
})
export class ConfirmationModalComponent {
    readonly modalTitle = input.required<string>();
    readonly description = input<string>('');

    readonly cancelText = input<string>('Annuler');
    readonly confirmText = input<string>('Confirmer');

    readonly confirm = output<void>();
    readonly cancel = output<void>();

    protected onConfirm(): void {
        this.confirm.emit();
    }

    protected onCancel(): void {
        this.cancel.emit();
    }
}
