import { Component } from '@angular/core';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';

@Component({
    selector: 'app-game-lobby',
    templateUrl: './lobby-page.component.html',
    styleUrl: './lobby-page.component.scss',
    imports: [NavBarComponent],
})
export class GameLobbyComponent {}
