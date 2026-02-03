import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationService } from '@app/services/navigation.service';

@Component({
    selector: 'app-game-lobby',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
})
export class GameLobbyComponent {
    constructor(private navigationService: NavigationService) {}

    goToHome(): void {
        this.navigationService.goHome();
    }
}
