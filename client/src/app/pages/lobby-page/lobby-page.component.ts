import { Component, inject } from '@angular/core';

import { NavigationService } from '@app/services/navigation.service';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';

@Component({
    selector: 'app-game-lobby',

    imports: [HomeButtonComponent],
    templateUrl: './lobby-page.component.html',
    styleUrl: './lobby-page.component.scss',
})
export class GameLobbyComponent {
    private navigationService = inject(NavigationService);

    goToHome(): void {
        this.navigationService.goHome();
    }
}
