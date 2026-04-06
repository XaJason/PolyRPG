import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TURN_DURATION_SECONDS } from '@common/constants';
import { FlagTransferRequestedPayload } from '@common/interface/socket-emit-payloads.interface';

const LOW_TIME_WARNING_RATIO = 0.25;

@Component({
    selector: 'app-flag-transfer-modal',
    templateUrl: './flag-transfer-modal.component.html',
    styleUrl: './flag-transfer-modal.component.scss',
    imports: [MatIconModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FlagTransferModalComponent {
    readonly transfer = input.required<FlagTransferRequestedPayload>();
    readonly timeRemaining = input.required<number>();

    readonly accept = output<void>();
    readonly refuse = output<void>();

    protected readonly turnDurationSeconds = TURN_DURATION_SECONDS;
    protected readonly isLowTime = computed(() => this.timeRemaining() / TURN_DURATION_SECONDS < LOW_TIME_WARNING_RATIO);

    protected onAccept(): void {
        this.accept.emit();
    }

    protected onRefuse(): void {
        this.refuse.emit();
    }
}
