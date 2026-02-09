import { Component } from '@angular/core';

import { NavigationService } from '@app/services/navigation.service';

@Component({
    selector: 'app-game-lobby',
    imports: [],
    templateUrl: './lobby-page.component.html',
    styleUrl: './lobby-page.component.scss',
})
export class GameLobbyComponent {
    constructor(private navigationService: NavigationService) {}

    goToHome(): void {
        this.navigationService.goHome();
    }
}
