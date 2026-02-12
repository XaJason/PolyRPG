import { NgOptimizedImage } from '@angular/common';
import { Component } from '@angular/core';

@Component({
    selector: 'app-player-avatar',
    imports: [NgOptimizedImage],
    templateUrl: './player-avatar.component.html',
})
export class PlayerAvatarComponent {
    protected avatarUrl: string = 'assets/avatars/cropped/avatar1.png';
    protected playerName: string = 'EveryoneisStef';
    // TODO: Add logic to retrieve avatar and player name from player creation view
}
