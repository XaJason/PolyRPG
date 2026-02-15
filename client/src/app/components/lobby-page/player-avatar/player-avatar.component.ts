import { Component } from '@angular/core';

@Component({
    selector: 'app-player-avatar',
    templateUrl: './player-avatar.component.html',
    styleUrls: ['./player-avatar.component.scss'],
})
export class PlayerAvatarComponent {
    protected avatarUrl: string = 'assets/avatars/cropped/avatar1.png';
    protected playerName: string = 'EveryoneisStef';
    // TODO: Add logic to retrieve avatar and player name from player creation view
}
