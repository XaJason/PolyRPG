import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';

@Injectable({
    providedIn: 'root',
})
export class NavigationService {
    private router = inject(Router);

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

    goToCreatePlayer(mapId: string): void {
        this.router.navigate(['/', RoutePath.Player], {
            queryParams: {
                mapId,
            },
        });
    }

    goToPlayerCreation(gameId: string): void {
        this.router.navigate(['/', RoutePath.Player], {
            queryParams: {
                gameId,
            },
        });
    }

    goToPlayerPage(params: { mapId?: string; gameId?: string }) {
        this.router.navigate([RoutePath.Player], { queryParams: params });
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
}
