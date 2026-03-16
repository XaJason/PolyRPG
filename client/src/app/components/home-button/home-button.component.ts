import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';

@Component({
    selector: 'app-home-button',
    templateUrl: './home-button.component.html',
    imports: [MatIconModule],
})
export class HomeButtonComponent {
    private readonly sessionLeaveService = inject(SessionLeaveService);

    protected onClick(): void {
        this.sessionLeaveService.leaveToHome();
    }
}
