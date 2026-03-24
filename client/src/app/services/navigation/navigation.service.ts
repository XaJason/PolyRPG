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

    goHome(): void {
        this.router.navigate(['/', RoutePath.Home]);
    }

    goToLobby(gameId: string): void {
        this.router.navigate(['/', RoutePath.Lobby], {
            queryParams: {
                gameId,
            },
        });
    }

    goToPlayerPage(params: { mapId?: string; gameId?: string }): void {
        this.router.navigate(['/', RoutePath.Player], { queryParams: params });
    }

    goToJoinGame(): void {
        this.router.navigate(['/', RoutePath.JoinGame]);
    }

    goToAdmin(): void {
        this.router.navigate(['/', RoutePath.Admin]);
    }

    goToEdit(id: string): void {
        this.router.navigate(['/', RoutePath.Edit], {
            queryParams: {
                id,
            },
        });
    }

    goToCreate(gameType: GameType, mapSize: MapSize): void {
        this.router.navigate(['/', RoutePath.Edit], {
            queryParams: {
                gameType,
                mapSize,
            },
        });
    }

    goToGame(gameId: string): void {
        this.router.navigate(['/', RoutePath.Game], { queryParams: { gameId } });
    }

    goToFinalStats(gameId: string): void {
        this.router.navigate(['/', RoutePath.FinalStats], { queryParams: { gameId } });
    }
}
