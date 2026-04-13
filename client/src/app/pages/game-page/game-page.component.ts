import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { FlagTransferModalComponent } from '@app/components/game/game-action-modals/flag-transfer-modal/flag-transfer-modal.component';
import { GameCombatModalComponent } from '@app/components/game/game-action-modals/game-combat-modal/game-combat-modal.component';
import { GameStatsComponent } from '@app/components/game/game-stats/game-stats.component';
import { GameTileAreaComponent } from '@app/components/game/game-tile-area/game-tile-area.component';
import { InfoPillComponent } from '@app/components/info-pill/info-pill.component';
import { MessagesComponent } from '@app/components/messages/messages.component';
import { GameNavBarComponent } from '@app/components/nav-bar/game-nav-bar/game-nav-bar.component';
import { PlayerGameInfoCardComponent } from '@app/components/player-game-info-card/player-game-info-card.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { WASD_DIRECTIONS } from '@app/constants/directions.constants';
import {
    AVATAR_ICON_SIZE,
    buildActionResultMessage,
    DEBUG_MODE_TOGGLE_KEY,
    GAME_OVER_REDIRECT_DELAY_MS,
    PLAYER_TURN_ACTIVE_TEXT,
    PLAYER_TURN_PRE_TURN_NOTIFICATION,
    PLAYER_TURN_PRE_TURN_TEXT,
    PLAYER_TURN_SELF_TEXT,
    PLAYER_TURN_WAITING_TEXT,
    PRE_TURN_DELAY_SECONDS,
} from '@app/constants/game.constants';
import * as Messages from '@app/constants/messages.constants';
import { ChatService } from '@app/services/chat/chat.service';
import { LogsService } from '@app/services/game-logs/logs.service';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameService } from '@app/services/game/game.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { ACTIONABLE_DIRECTIONS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { GameType } from '@common/enum/game-type.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { CombatFinalResultsPayload, PlayerActionPayload, SanctuaryInteractionPayload } from '@common/interface/socket-emit-payloads.interface';
// eslint-disable-next-line max-len -- The linter automatically inlines this import, even if we manually divide it into two lines
import { SanctuaryInteractionModalComponent } from '@app/components/game/game-action-modals/sanctuary-interaction-modal/sanctuary-interaction-modal.component';
import { NotificationService } from '@app/services/notification/notification.service';
import { GamePageUtils } from '@app/utils/game-page.utils';
import { findPlayerById } from '@app/utils/player-lookup.utils';
import { Subscription, timer } from 'rxjs';

const EMPTY_PLAYER_MAP = new Map<string, Player>();

@Component({
    selector: 'app-game-page',
    imports: [
        GameNavBarComponent,
        InfoPillComponent,
        MatIconModule,
        PlayerGameInfoCardComponent,
        GameTileAreaComponent,
        GameStatsComponent,
        MessagesComponent,
        GameCombatModalComponent,
        FlagTransferModalComponent,
        SanctuaryInteractionModalComponent,
    ],
    templateUrl: './game-page.component.html',
    styleUrl: './game-page.component.scss',
    // eslint-disable-next-line @typescript-eslint/naming-convention -- This naming convention is that of the browser, and its case cannot be modified
    host: { '(window:keyup)': 'onKeyUp($event)' },
})
export class GamePageComponent implements OnInit {
    private readonly chatService = inject(ChatService);
    private readonly gameCtfService = inject(GameCtfService);
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly navigationService = inject(NavigationService);
    private readonly notificationService = inject(NotificationService);
    private readonly socketService = inject(SocketService);
    private readonly logsService = inject(LogsService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly document = inject(DOCUMENT);
    private gameOverRedirectTimeoutId?: Subscription;

    protected readonly game = this.gameService.getGame();
    protected readonly turnTimeRemaining = this.gameService.getCountdown();
    protected readonly isPreTurnNotificationVisible = signal(false);
    protected readonly isActionTargetSelectionActive = signal(false);
    protected readonly isGameReady = signal(false);
    protected readonly movementBlocked = this.gameCtfService.movementBlocked;
    protected readonly pendingFlagTransferRequest = this.gameCtfService.pendingIncomingTransfer;
    protected readonly showSanctuaryInteractionModal = signal<Direction | null>(null);

    protected readonly currentTurnPlayerId = this.gameService.getCurrentTurnPlayerId();

    protected readonly isCurrentPlayerMe = computed(
        () => this.playerService.getPlayer()?.id === this.gameService.currentTurnPlayer()?.id && !this.isPreTurnNotificationVisible(),
    );

    protected readonly playerTurnText = computed(() => {
        if (!this.isGameReady()) return PLAYER_TURN_WAITING_TEXT;
        if (this.isPreTurnNotificationVisible()) return PLAYER_TURN_PRE_TURN_TEXT(this.displayedTurnPlayerName(), this.turnTimeRemaining());
        if (this.isCurrentPlayerMe()) return PLAYER_TURN_SELF_TEXT;
        return PLAYER_TURN_ACTIVE_TEXT(this.displayedTurnPlayerName());
    });

    protected readonly availableMoves = this.gameService.getAvailableMoves();
    protected readonly displayedTurnPlayerName = computed(() => {
        return this.gameService.currentTurnPlayer()?.name ?? '?';
    });

    private readonly playersById = computed(() => {
        const game = this.game();
        if (!game) return EMPTY_PLAYER_MAP;

        const playersById = new Map<string, Player>();
        for (const player of game.players) {
            playersById.set(player.id, player);
        }

        return playersById;
    });

    protected readonly selfPlayer = computed(() => {
        const selfId = this.playerService.getPlayer()?.id;
        if (!selfId) return null;

        return this.playersById().get(selfId) ?? null;
    });
    protected readonly localPlayerName = computed(() => this.selfPlayer()?.name ?? null);

    private readonly adjacentPlayersByCoordinate = computed(() => {
        const game = this.game();
        const self = this.selfPlayer();
        const selfPosition = self?.state.position;

        if (!game || !self || !selfPosition) {
            return EMPTY_PLAYER_MAP;
        }

        const adjacentCoordinateKeys = GamePageUtils.buildAdjacentCoordinateKeys(selfPosition);
        return GamePageUtils.buildAdjacentPlayersByCoordinate(game, self, adjacentCoordinateKeys);
    });

    protected readonly currentPlayerCount = this.gameService.currentPlayerCount;
    protected readonly isSelfInTurn = computed(() => {
        return this.currentTurnPlayerId() === this.selfPlayer()?.id;
    });

    protected readonly canInteractDuringTurn = computed(() => {
        return this.isSelfInTurn() && !this.isPreTurnNotificationVisible() && !this.movementBlocked();
    });

    protected readonly canEndTurn = computed(() => {
        const game = this.game();
        const self = this.selfPlayer();
        if (!game || !self) return false;

        if (this.isPreTurnNotificationVisible() || this.isCombatActive()) return false;

        if (game.debugMode && self.isHost) return true;
        return this.isSelfInTurn();
    });

    protected readonly canExecuteAction = computed(() => {
        const self = this.selfPlayer();
        const hasRemainingActions = !!self && self.state.remainingActions > 0;
        const hasInteractableObjectNearby = this.hasInteractableTileNearby();
        return this.canInteractDuringTurn() && hasRemainingActions && hasInteractableObjectNearby;
    });

    protected readonly isCombatActive = this.gameService.isCombatActive();

    protected readonly isSelfInCombat = computed(() => {
        const playersInCombat = this.gameService.getPlayersInCombat();

        return (
            this.isCombatActive() &&
            playersInCombat()?.some((player) => {
                return player.id === this.selfPlayer()?.id;
            })
        );
    });

    protected readonly actionTargetTiles = computed(() => {
        const selfPosition = this.selfPlayer()?.state.position;
        if (!selfPosition) {
            return [];
        }

        let validActionTargets: Coordinate[] = [];

        for (const direction of ACTIONABLE_DIRECTIONS) {
            const targetCoordinate = GamePageUtils.getCoordinateForDirection(selfPosition, direction);

            const validTargetsForDirection = this.getValidActionTarget(targetCoordinate);
            validActionTargets = validActionTargets.concat(validTargetsForDirection);
        }

        return validActionTargets;
    });

    protected readonly avatarIconSize = AVATAR_ICON_SIZE;

    ngOnInit(): void {
        if (!this.playerService.getPlayer() || !this.game()) {
            this.navigationService.goHome();
            return;
        }
        const gameId = this.gameService.getGame()()?.id ?? DEFAULT_LOBBY_ID;
        this.chatService.initialize(gameId);
        this.logsService.initialize(gameId);
        this.setupTurnSubscriptions();
        this.setupCombatEndHandler();
        this.setupActionResultMessageHandler();
        this.emitGameJoined();
    }

    private emitGameJoined(): void {
        const playerId = this.playerService.getPlayer()?.id;
        const game = this.game();

        if (!game) return;
        this.socketService.emit(SocketEvents.GameJoined, { gameId: game.id, playerId });
    }

    private setupTurnSubscriptions(): void {
        this.gameService.onGameReady$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.isGameReady.set(true);
        });
        const onTurnStarting$ = this.gameService.onTurnStarting$;
        onTurnStarting$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ playerInTurnId }) => {
            this.isPreTurnNotificationVisible.set(true);
            this.isActionTargetSelectionActive.set(false);

            // Dismiss currently open modals
            this.showSanctuaryInteractionModal.set(null);

            const playerName = this.getPlayerFromId(playerInTurnId)?.name ?? '?';
            this.notificationService.show(PLAYER_TURN_PRE_TURN_NOTIFICATION(playerName, PRE_TURN_DELAY_SECONDS));
        });
        const onTurnStarted$ = this.gameService.onTurnStarted$;
        onTurnStarted$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.isPreTurnNotificationVisible.set(false);
            this.isActionTargetSelectionActive.set(false);
        });

        this.setupGameOverHandlers();
        this.registerDestroyCleanup();
    }

    private setupCombatEndHandler(): void {
        this.gameService.onCombatFinalResults$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data: CombatFinalResultsPayload) => {
            this.notificationService.show(Messages.buildCombatEndMessage(data.message));
        });
    }

    private setupGameOverHandlers(): void {
        this.gameService.onGameOver$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((payload) => {
            if (this.gameOverRedirectTimeoutId) return;

            const game = this.game();
            if (game === null) {
                this.notificationService.show(Messages.GAME_OVER_FALLBACK_MESSAGE);
                return;
            }

            const winnerPlayerId = payload.winnerPlayerId ?? payload.winnerPlayerIds?.find((winnerId) => !!winnerId);
            this.displayGameOverNotification(game, winnerPlayerId);

            const gameId = game.id;
            this.gameOverRedirectTimeoutId = timer(GAME_OVER_REDIRECT_DELAY_MS).subscribe(() => {
                this.navigationService.goToFinalStats(gameId);
            });
        });
    }

    setupActionResultMessageHandler(): void {
        this.gameService.onActionResultMessage$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ message }) => {
            this.notificationService.show(buildActionResultMessage(message));
        });
    }

    private displayGameOverNotification(game: Game, winnerPlayerId?: string) {
        const winnerName = game.players.find((player) => player.id === winnerPlayerId)?.name ?? 'Un joueur';
        const gameOverNotification =
            game.gameMap.gameType === GameType.Classic
                ? Messages.buildGameOverClassicMessage(winnerName)
                : Messages.buildGameOverCTFMessage(winnerName);
        this.notificationService.show(gameOverNotification);
    }

    private registerDestroyCleanup(): void {
        this.destroyRef.onDestroy(() => {
            if (this.gameOverRedirectTimeoutId) {
                this.gameOverRedirectTimeoutId.unsubscribe();
            }
        });
    }

    protected getPlayerFromId(playerId: string): Player | null {
        const currentGame = this.game();
        return currentGame ? findPlayerById(playerId, currentGame) : null;
    }

    protected onEndTurnClick(): void {
        const game = this.game();
        if (!game) return;

        const canEndTurn = this.canEndTurn();
        if (!canEndTurn) return;

        const playerId = game.turnOrder.at(game.currentPlayerIndex);
        if (!playerId) return;

        this.isActionTargetSelectionActive.set(false);

        this.gameService.endTurn({
            gameId: game.id,
            playerId,
        });
    }
    protected onExecuteActionClick(): void {
        if (!this.canExecuteAction()) {
            return;
        }

        this.isActionTargetSelectionActive.update((isActive) => !isActive);
    }

    protected onActionTargetTileClick(targetCoordinate: Coordinate): void {
        const game = this.game();
        const self = this.selfPlayer();
        const direction = GamePageUtils.getDirectionForActionTarget(self?.state.position, game, targetCoordinate);
        const isClickedTileActionable = this.actionTargetTiles().some(
            (coordinate) => coordinate.x === targetCoordinate.x && coordinate.y === targetCoordinate.y,
        );
        const isActionReady = !!game && !!self && direction !== null;
        const canDoAction = isActionReady && isClickedTileActionable && this.isActionTargetSelectionActive() && this.canExecuteAction();

        if (!canDoAction) {
            return;
        }

        this.isActionTargetSelectionActive.set(false);
        this.emitAction(game, direction, targetCoordinate);
    }

    protected onAcceptFlagTransfer(): void {
        this.gameCtfService.acceptFlagTransfer();
    }

    protected onRefuseFlagTransfer(): void {
        this.gameCtfService.refuseFlagTransfer();
    }

    private emitAction(game: Game, direction: Direction, targetCoordinate: Coordinate): void {
        const self = this.selfPlayer();
        if (self === null) return;

        const payload: PlayerActionPayload = { gameId: game.id, playerId: self.id, direction };
        const transferTargetName = GamePageUtils.getTransferTargetNameAt(self, game, targetCoordinate, this.adjacentPlayersByCoordinate());
        const enemyAtTarget = GamePageUtils.hasEnemyAt(self, this.adjacentPlayersByCoordinate(), targetCoordinate);

        if (transferTargetName) {
            this.gameCtfService.sendFlagTransferRequest(transferTargetName);
        } else if (enemyAtTarget) {
            this.gameService.playerAttack(payload);
        } else if (GamePageUtils.isDoorAt(game, targetCoordinate)) {
            this.gameService.toggleDoor(payload);
        } else if (GamePageUtils.isSanctuaryAt(game, targetCoordinate)) {
            this.showSanctuaryInteractionModal.set(direction);
        } else {
            this.gameService.playerAttack(payload);
        }
    }

    protected confirmSanctuaryInteraction(mode: SanctuaryInteractionMode): void {
        const game = this.game();
        const self = this.selfPlayer();
        const direction = this.showSanctuaryInteractionModal();

        if (game === null || self === null || direction === null) return;

        const payload: SanctuaryInteractionPayload = { gameId: game.id, playerId: self.id, direction, mode };

        this.gameService.interactWithSanctuary(payload);

        this.showSanctuaryInteractionModal.set(null);
    }

    private hasInteractableTileNearby(): boolean {
        return this.actionTargetTiles().length > 0;
    }

    private getValidActionTarget(coordinate: Coordinate): Coordinate[] {
        return GamePageUtils.getActionTargetAt(this.selfPlayer(), this.game(), coordinate, this.adjacentPlayersByCoordinate());
    }

    private isTextInputFocused(): boolean {
        const focusedElement = this.document.activeElement;
        if (!focusedElement) {
            return false;
        }

        return focusedElement.tagName === 'INPUT' || focusedElement.tagName === 'TEXTAREA';
    }

    protected onKeyUp(event: KeyboardEvent): void {
        if (this.isTextInputFocused()) return;

        if (event.key.toLowerCase() === DEBUG_MODE_TOGGLE_KEY) {
            this.gameService.attemptDebugModeToggle();
            return;
        }

        const direction = WASD_DIRECTIONS[event.code];
        if (direction === null) return;

        // Block initiator movement while a transfer is pending
        if (this.game()?.pendingFlagTransfer?.initiatorName === this.localPlayerName() || !this.canInteractDuringTurn()) return;

        const game = this.game();
        const self = this.selfPlayer();
        if (!game || !self) return;
        this.isActionTargetSelectionActive.set(false);

        this.gameService.playerMove({
            gameId: game.id,
            playerId: self.id,
            direction,
        });
    }
}
