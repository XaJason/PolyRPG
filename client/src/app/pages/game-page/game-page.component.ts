import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, HostListener, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GameControlsComponent } from '@app/components/game/game-controls/game-controls.component';
import { GameInfoSidebarComponent } from '@app/components/game/game-info-sidebar/game-info-sidebar.component';
import { GameStatsComponent } from '@app/components/game/game-stats/game-stats.component';
import { GameTileAreaComponent } from '@app/components/game/game-tile-area/game-tile-area.component';
import { ChatComponent } from '@app/components/chat/chat.component';
import { GameNavBarComponent } from '@app/components/nav-bar/game-nav-bar/game-nav-bar.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { WASD_DIRECTIONS } from '@app/constants/directions.constants';
import { DEBUG_MODE_TOGGLE_KEY, GAME_OVER_REDIRECT_DELAY_MS } from '@app/constants/game.constants';
import { buildGameOverReasonMessage } from '@app/constants/messages';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Direction } from '@common/enum/direction.enum';
import { MOVEMENTS } from '@common/constants';
import { Subscription, timer } from 'rxjs';

const ATTACK_DIRECTIONS: Direction[] = [Direction.Up, Direction.Right, Direction.Down, Direction.Left];

@Component({
    selector: 'app-game-page',
    imports: [GameNavBarComponent, ChatComponent, GameInfoSidebarComponent, GameControlsComponent, GameTileAreaComponent, GameStatsComponent],
    templateUrl: './game-page.component.html',
    styleUrl: './game-page.component.scss',
    providers: [SessionLeaveService],
})
export class GamePageComponent implements OnInit {
    private readonly chatService = inject(ChatService);
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly navigationService = inject(NavigationService);
    private readonly sessionLeaveService = inject(SessionLeaveService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly document = inject(DOCUMENT);
    private gameOverRedirectTimeoutId?: Subscription;

    protected readonly game = this.gameService.getGame();
    protected readonly availableMoves = this.gameService.getAvailableMoves();
    protected readonly selfPlayer = this.gameService.getSelfPlayer();
    protected readonly isSelfInTurn = this.gameService.getIsSelfInTurn();
    protected readonly isPreTurnNotificationVisible = this.gameService.getIsPreTurnNotificationVisible();
    protected readonly isActionTargetSelectionActive = this.gameService.getIsActionTargetSelectionActive();
    protected readonly canInteractDuringTurn = this.gameService.getCanInteractDuringTurn();
    protected readonly actionTargetTiles = this.gameService.getActionTargetTiles();

    ngOnInit(): void {
        if (!this.playerService.getPlayer() || !this.game()) {
            this.navigationService.goHome();
            return;
        }
        this.chatService.initialize(this.gameService.getGame()()?.id ?? DEFAULT_LOBBY_ID);
        this.setupGameOverHandlers();
        this.registerDestroyCleanup();
    }

    private setupGameOverHandlers(): void {
        this.gameService.onGameOver$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ winnerPlayerId }) => {
            if (this.gameOverRedirectTimeoutId) {
                return;
            }
            const winnerName = this.game()?.players.find((player) => player.id === winnerPlayerId)?.name ?? 'Un joueur';
            const reason = buildGameOverReasonMessage(winnerName);
            this.gameOverRedirectTimeoutId = timer(GAME_OVER_REDIRECT_DELAY_MS).subscribe(() => {
                this.sessionLeaveService.leaveToHome(reason);
            });
        });
    }

    private registerDestroyCleanup(): void {
        this.destroyRef.onDestroy(() => {
            if (this.gameOverRedirectTimeoutId) {
                this.gameOverRedirectTimeoutId.unsubscribe();
            }
        });
    }

    protected onActionTargetTileClick(targetCoordinate: Coordinate): void {
        const game = this.game();
        const self = this.selfPlayer();
        const direction = this.getAttackDirectionToTargetTile(targetCoordinate);

        const hasRemainingActions = !!self && self.state.remainingActions > 0;
        const isActionReady = !!game && !!self && direction !== null && hasRemainingActions;
        const canAttack = isActionReady && this.isActionTargetSelectionActive() && this.canInteractDuringTurn();

        if (!canAttack) {
            return;
        }

        this.gameService.setActionTargetSelectionActive(false);

        this.gameService.playerAttack({
            gameId: game.id,
            playerId: self.id,
            direction,
        });
    }

    private getAttackDirectionToTargetTile(targetCoordinate: Coordinate): Direction | null {
        const selfPosition = this.selfPlayer()?.state.position;
        if (!selfPosition) {
            return null;
        }

        const isTargetTileAttackable = this.actionTargetTiles().some((coordinate) => {
            return coordinate.x === targetCoordinate.x && coordinate.y === targetCoordinate.y;
        });
        if (!isTargetTileAttackable) return null;

        for (const direction of ATTACK_DIRECTIONS) {
            const adjacentCoordinate = this.getCoordinateForDirection(selfPosition, direction);
            if (adjacentCoordinate.x === targetCoordinate.x && adjacentCoordinate.y === targetCoordinate.y) {
                return direction;
            }
        }

        return null;
    }

    private getCoordinateForDirection(position: Coordinate, direction: Direction): Coordinate {
        const movement = MOVEMENTS[direction];
        return {
            x: position.x + movement.x,
            y: position.y + movement.y,
        };
    }

    private isTextInputFocused(): boolean {
        const focusedElement = this.document.activeElement;
        if (!focusedElement) {
            return false;
        }

        return focusedElement.tagName === 'INPUT' || focusedElement.tagName === 'TEXTAREA';
    }

    @HostListener('window:keyup', ['$event'])
    protected onKeyUp(event: KeyboardEvent): void {
        if (this.isTextInputFocused()) return;

        const direction = WASD_DIRECTIONS[event.code];
        if (direction === null) return;
        if (!this.canInteractDuringTurn()) return;

        const game = this.game();
        const self = this.selfPlayer();
        if (!game || !self) return;
        this.gameService.setActionTargetSelectionActive(false);

        this.gameService.playerMove({
            gameId: game.id,
            playerId: self.id,
            direction,
        });
    }

    @HostListener('window:keydown', ['$event'])
    protected onKeyDown(event: KeyboardEvent): void {
        if (this.isTextInputFocused()) return;

        if (event.key.toLowerCase() !== DEBUG_MODE_TOGGLE_KEY) return;

        this.gameService.attemptDebugModeToggle();
    }
}
