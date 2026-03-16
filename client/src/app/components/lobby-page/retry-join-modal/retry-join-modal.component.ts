import { Component, inject, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';

@Component({
    selector: 'app-retry-join-modal',
    templateUrl: './retry-join-modal.component.html',
    styleUrl: './retry-join-modal.component.scss',
    imports: [MatIconModule],
})
export class RetryJoinModalComponent {
    private readonly sessionLeaveService = inject(SessionLeaveService);

    readonly isVisible = input<boolean>(false);
    readonly retryJoin = output<void>();

    protected onRetryClicked(): void {
        this.retryJoin.emit();
    }

    protected onGiveUpClicked(): void {
        this.sessionLeaveService.leaveToHome();
    }
}
