import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';

@Injectable({
    providedIn: 'root',
})
export class NavigationService {
    private readonly router = inject(Router);

    public goHome(): void {
        this.router.navigate(['/', RoutePath.Home]);
    }

    public goToLobby(gameId: string): void {
        this.router.navigate(['/', RoutePath.Lobby], {
            queryParams: {
                gameId,
            },
        });
    }

    public goToPlayerPage(params: { mapId?: string; gameId?: string }): void {
        this.router.navigate(['/', RoutePath.Player], { queryParams: params });
    }

    public goToJoinGame(): void {
        this.router.navigate(['/', RoutePath.JoinGame]);
    }

    public goToAdmin(): void {
        this.router.navigate(['/', RoutePath.Admin]);
    }

    public goToEdit(id: string): void {
        this.router.navigate(['/', RoutePath.Edit], {
            queryParams: {
                id,
            },
        });
    }

    public goToCreate(gameType: GameType, mapSize: MapSize): void {
        this.router.navigate(['/', RoutePath.Edit], {
            queryParams: {
                gameType,
                mapSize,
            },
        });
    }

    public goToGame(gameId: string): void {
        this.router.navigate(['/', RoutePath.Game], { queryParams: { gameId } });
    }
}
