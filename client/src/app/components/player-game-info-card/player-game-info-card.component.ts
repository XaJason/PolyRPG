import { NgOptimizedImage } from '@angular/common';
import { Component, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game/game.service';
import { Player } from '@common/interface/player.interface';

const AVATAR_ICON_SIZE = 96;

@Component({
    selector: 'app-player-game-info-card',
    imports: [NgOptimizedImage, MatIconModule],
    templateUrl: './player-game-info-card.component.html',
    styleUrl: './player-game-info-card.component.scss',
})
export class PlayerGameInfoCardComponent implements OnInit {
    private readonly destroyRef = inject(DestroyRef);
    private readonly gameService = inject(GameService);

    public readonly player = input.required<Player>();

    protected readonly avatarIconSize = AVATAR_ICON_SIZE;

    protected isCurrentPlayer = signal(false);

    public ngOnInit() {
        this.gameService.onGameStateChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((game) => {
            const isCurPlayer = game.game.currentPlayerIndex === game.game.players.indexOf(this.player());
            this.isCurrentPlayer.set(isCurPlayer);
        });
    }
}
