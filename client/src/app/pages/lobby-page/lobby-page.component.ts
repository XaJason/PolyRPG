import { Component, inject } from '@angular/core';

import { NavigationService } from '@app/services/navigation.service';

@Component({
    selector: 'app-game-lobby',
    imports: [],
    templateUrl: './lobby-page.component.html',
    styleUrl: './lobby-page.component.scss',
})
export class GameLobbyComponent {
    private navigationService = inject(NavigationService);

    goToHome(): void {
        this.navigationService.goHome();
    }
}
