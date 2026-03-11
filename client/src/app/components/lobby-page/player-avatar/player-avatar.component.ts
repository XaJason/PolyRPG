import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Player } from '@common/interface/player.interface';

@Component({
    selector: 'app-player-avatar',
    templateUrl: './player-avatar.component.html',
    styleUrls: ['./player-avatar.component.scss'],
    imports: [MatIconModule],
})
export class PlayerAvatarComponent {
    public readonly player = input.required<Player>();
    public readonly isMe = input<boolean>(false);
    public readonly isHost = input<boolean>(false);

    public readonly canExclude = input<boolean>(false);
    public readonly exclude = output<void>();
    protected get avatarUrl(): string {
        const avatarIndex = this.player().avatarIndex;
        return `assets/avatars/cropped/avatar${avatarIndex}.png`;
    }

    protected get playerName(): string {
        return this.player().name;
    }

    protected onExcludeClick(): void {
        this.exclude.emit();
    }
}
