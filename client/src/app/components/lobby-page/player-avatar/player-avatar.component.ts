import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { PlayerService } from '@app/services/player.service';
import { PlayerInfo } from '@common/interface/player.interface';
import { Observable } from 'rxjs';

@Component({
    selector: 'app-player-avatar',
    imports: [AsyncPipe],
    templateUrl: './player-avatar.component.html',
    styleUrls: ['./player-avatar.component.scss'],
})
export class PlayerAvatarComponent {
    private playerService = inject(PlayerService);

    protected readonly playerInfo$: Observable<PlayerInfo | null> = this.playerService.playerInfo$;

    protected getAvatarUrl(info: PlayerInfo): string {
        return `assets/avatars/cropped/avatar${info.avatarNumber}.png`;
    }
}
