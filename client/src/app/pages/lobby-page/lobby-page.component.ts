import { Component } from '@angular/core';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrl: './lobby-page.component.scss',
    imports: [NavBarComponent, PlayerAvatarComponent],
})
export class LobbyPageComponent {}
