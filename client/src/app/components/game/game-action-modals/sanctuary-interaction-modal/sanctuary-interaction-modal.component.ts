import { Component, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';

@Component({
    selector: 'app-sanctuary-interaction-modal',
    templateUrl: './sanctuary-interaction-modal.component.html',
    styleUrl: './sanctuary-interaction-modal.component.scss',
    imports: [MatIconModule],
})
export class SanctuaryInteractionModalComponent {
    readonly confirm = output<SanctuaryInteractionMode>();
    readonly cancel = output<void>();

    protected readonly sanctuaryInteractionMode = SanctuaryInteractionMode;
    protected selectedMode: SanctuaryInteractionMode = SanctuaryInteractionMode.Normal;

    protected selectMode(mode: SanctuaryInteractionMode): void {
        this.selectedMode = mode;
    }

    protected onConfirm(): void {
        this.confirm.emit(this.selectedMode);
    }

    protected onCancel(): void {
        this.cancel.emit();
    }
}
