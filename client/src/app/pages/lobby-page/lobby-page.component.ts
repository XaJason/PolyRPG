import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationService } from '@app/services/navigation.service';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';

@Component({
    selector: 'app-game-lobby',
    imports: [CommonModule, HomeButtonComponent],
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
})
export class GameLobbyComponent {
    constructor(private navigationService: NavigationService) {}

    goToHome(): void {
        this.navigationService.goHome();
    }
}
