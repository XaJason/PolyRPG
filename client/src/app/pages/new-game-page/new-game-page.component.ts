import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game.service';
import { NavigationService } from '@app/services/navigation.service';
import { SocketService } from '@app/services/socket.service';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
    selector: 'app-game-creation',
    standalone: true,
    imports: [CommonModule, MatIconModule],
    templateUrl: './new-game-page.component.html',
    styleUrls: ['./new-game-page.component.scss'],
})
export class GameCreationComponent implements OnInit, OnDestroy {
    hoveredGame: string | null = null;
    games: GameMapInfo[] = [];
    availableGames: Map<string, string> = new Map();
    private destroy$ = new Subject<void>();

    constructor(
        private gameService: GameService,
        private navigationService: NavigationService,
        private socketService: SocketService,
    ) {}

    ngOnInit(): void {
        this.loadGames();
        this.socketService.onReloadRequested$.pipe(takeUntil(this.destroy$)).subscribe(() => {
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
                this.gameService.fetchImages(this.games, this.availableGames);
            },
            error: () => {
                // Error loading games
            },
        });
    }

    goToHome(): void {
        this.navigationService.goHome();
    }

    createGame(): void {
        this.navigationService.goToCreatePlayer();
    }

    onGameHover(gameId: string): void {
        this.hoveredGame = gameId;
    }

    onGameLeave(): void {
        this.hoveredGame = null;
    }
}
