import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { GameService } from '@app/services/game.service';
import { SocketService } from '@app/services/socket.service';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
    selector: 'app-game-creation',
    standalone: true,
    imports: [CommonModule, MatIconModule],
    templateUrl: './new-game-page.component.html',
    styleUrls: ['./new-game-page.component.css'],
})
export class GameCreationComponent implements OnInit, OnDestroy {
    hoveredGame: string | null = null;
    games: GameMapInfo[] = [];
    availableGames: Map<string, string> = new Map();
    private destroy$ = new Subject<void>();

    constructor(
        private router: Router,
        private gameService: GameService,
        private socketService: SocketService,
    ) {}

    ngOnInit(): void {
        this.loadGames();
        this.socketService.onReloadRequested$
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => {
                this.loadGames();
            });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    loadGames(): void {
        this.gameService.getAllGames().subscribe({
            next: (data) => {
                this.games = data.filter((game) => game.isVisible);
                this.fetchImages();
            },
        });
    }

    fetchImages(): void {
        for (const game of this.games) {
            this.gameService.getMapPreview(game.id).subscribe({
                next: (imageData) => {
                    if (imageData.previewImage) {
                        this.availableGames.set(game.id, imageData.previewImage);
                    }
                },
            });
        }
    }

    loadImage(gameId: string): string {
        return this.availableGames.get(gameId) || '';
    }

    goToHome(): void {
        this.router.navigate(['/']);
    }

    createGame(): void {
        this.router.navigate(['/player']);
    }

    onGameHover(gameId: string): void {
        this.hoveredGame = gameId;
    }

    onGameLeave(): void {
        this.hoveredGame = null;
    }
}
