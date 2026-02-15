import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
    selector: 'app-player-avatar',
    templateUrl: './player-avatar.component.html',
    styleUrls: ['./player-avatar.component.scss'],
    imports: [MatIconModule],
})
export class PlayerAvatarComponent {
    protected avatarUrl: string = 'assets/avatars/cropped/avatar1.png';
    protected playerName: string = 'EveryoneisStef';
    // TODO: Add kick button logic

    // TODO: Add logic to retrieve avatar and player name from player creation view
}
