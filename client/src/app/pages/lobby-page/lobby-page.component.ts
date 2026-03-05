import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';

const DEFAULT_LOBBY_ID = 'lobby-default';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, ChatComponent],
})
export class LobbyPageComponent {
    private route = inject(ActivatedRoute);
    protected roomId: string = `${this.route.snapshot.paramMap.get('id') ?? DEFAULT_LOBBY_ID}-chat`;

    // TODO: Replace with actual host check logic
    protected readonly isClientHost = signal(true);

    protected readonly hostNavButtons: NavBarButton[] = [
        {
            icon: 'play_arrow',
            label: 'Démarrer la partie',
            action: () => {
                this.onStartClicked();
            },
        },
    ];

    private onStartClicked() {
        // TODO: Implement start game logic
    }
}
