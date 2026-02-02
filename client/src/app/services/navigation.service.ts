import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { RoutePath } from '@app/enum/routes.enum';

@Injectable({
    providedIn: 'root',
})
export class NavigationService {
    constructor(private router: Router) {}

    goHome(): void {
        this.router.navigate(['/', RoutePath.HOME]);
    }

    goToLobby(): void {
        this.router.navigate(['/', RoutePath.LOBBY]);
    }

    goToCreatePlayer(): void {
        this.router.navigate(['/', RoutePath.PLAYER]);
    }

    goToEdit(id: string): void {
        this.router.navigate(['/', RoutePath.EDIT, id]);
    }

    goToCreate(gameType: GameType, mapSize: MapSize): void {
        this.router.navigate(['/', RoutePath.EDIT], {
            queryParams: {
                gameType,
                mapSize,
            },
        });
    }
}
