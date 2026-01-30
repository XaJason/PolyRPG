import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';

@Injectable({
    providedIn: 'root',
})
export class NavigationService {
    constructor(private router: Router) {}

    goHome(): void {
        this.router.navigate(['/home']);
    }
    goToLobby(): void {
        this.router.navigate(['/lobby']);
    }
    goToCreatePlayer(): void {
        this.router.navigate(['/player']);
    }
    goToEdit(id: string): void {
        this.router.navigate(['/edit', id]);
    }
    goToCreate(gameType: GameType, mapSize: MapSize): void {
        this.router.navigate(['/edit'], {
            queryParams: {
                gameType,
                mapSize,
            },
        });
    }
}
