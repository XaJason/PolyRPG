import { DestroyRef, Injectable, inject } from '@angular/core';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    ActionResultMessagePayload,
    ClosedGameRoomPayload,
    CombatCountdownInfoPayload,
    CombatFinalResultsPayload,
    CombatInfoPayload,
    CombatInitializedPayload,
    CountdownInfoPayload,
    DebugInfoPayload,
    FlagDroppedPayload,
    FlagTransferRequestedPayload,
    FlagTransferredPayload,
    GameOverPayload,
    GameStartedPayload,
    GameStateChangedPayload,
    LobbyNotificationPayload,
    MovesPayload,
    PlayerAttackedPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    PlayerMovedPayload,
    PlayerTeleportedPayload,
    TurnStartedPayload,
    TurnStartingPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameSocketService {
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly gameStore = inject(GameStoreService);
    private readonly gameCtfService = inject(GameCtfService);
    private readonly gameId = inject(GAME_ID, { optional: true });
    private readonly destroyRef = inject(DestroyRef);

    readonly onPlayerJoined$ = new Subject<PlayerJoinedPayload>();
    readonly onPlayerDisconnected$ = new Subject<PlayerDisconnectedPayload>();
    readonly onClosedGame$ = new Subject<ClosedGameRoomPayload>();
    readonly onGameStateChanged$ = new Subject<GameStateChangedPayload>();
    readonly onLobbyNotification$ = new Subject<LobbyNotificationPayload>();
    readonly onGameStarted$ = new Subject<void>();
    readonly onGameReady$ = new Subject<void>();
    readonly onTurnStarting$ = new Subject<TurnStartingPayload>();
    readonly onTurnStarted$ = new Subject<TurnStartedPayload>();
    readonly onPlayerMoved$ = new Subject<PlayerMovedPayload>();
    readonly onGameOver$ = new Subject<GameOverPayload>();
    readonly onCombatNextRound$ = new Subject<void>();
    readonly onCombatEnded$ = new Subject<void>();
    readonly onCombatFinalResults$ = new Subject<CombatFinalResultsPayload>();
    readonly onActionResultMessage$ = new Subject<ActionResultMessagePayload>();

    constructor() {
        const playerId = this.playerService.getPlayer()?.id;
        if (this.gameId && playerId) {
            this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId: this.gameId }, this.destroyRef);
            this.socketService.joinOnConnect(SocketEvents.JoinGameRoom, { gameId: this.gameId, playerId }, this.destroyRef);
        }

        this.setupSubscriptions();

        this.destroyRef.onDestroy(() => this.unsubscribeAll());
    }

    private unsubscribeAll() {
        this.socketService.unSubscribe(SocketEvents.PlayerJoined);
        this.socketService.unSubscribe(SocketEvents.PlayerDisconnected);
        this.socketService.unSubscribe(SocketEvents.ClosedGameRoom);
        this.socketService.unSubscribe(SocketEvents.GameStateChanged);
        this.socketService.unSubscribe(SocketEvents.LobbyNotification);
        this.socketService.unSubscribe(SocketEvents.GameStarting);
        this.socketService.unSubscribe(SocketEvents.GameStarted);
        this.socketService.unSubscribe(SocketEvents.CountdownInfo);
        this.socketService.unSubscribe(SocketEvents.TurnStarting);
        this.socketService.unSubscribe(SocketEvents.TurnStarted);
        this.socketService.unSubscribe(SocketEvents.PlayerMoved);
        this.socketService.unSubscribe(SocketEvents.CombatInitialized);
        this.socketService.unSubscribe(SocketEvents.CombatInfo);
        this.socketService.unSubscribe(SocketEvents.CombatNextRound);
        this.socketService.unSubscribe(SocketEvents.CombatCountdownInfo);
        this.socketService.unSubscribe(SocketEvents.CombatEnded);
        this.socketService.unSubscribe(SocketEvents.CombatFinalResults);
        this.socketService.unSubscribe(SocketEvents.PlayerAttacked);
        this.socketService.unSubscribe(SocketEvents.DebugInfo);
        this.socketService.unSubscribe(SocketEvents.PlayerTeleported);
        this.socketService.unSubscribe(SocketEvents.Moves);
        this.socketService.unSubscribe(SocketEvents.GameOver);
        this.socketService.unSubscribe(SocketEvents.FlagTransferRequested);
        this.socketService.unSubscribe(SocketEvents.FlagTransferred);
        this.socketService.unSubscribe(SocketEvents.FlagTransferRefused);
        this.socketService.unSubscribe(SocketEvents.FlagDropped);
    }

    private setupSubscriptions(): void {
        this.socketService.bindToSubject(SocketEvents.PlayerJoined, this.onPlayerJoined$);
        this.socketService.bindToSubject(SocketEvents.PlayerDisconnected, this.onPlayerDisconnected$);
        this.socketService.bindToSubject(SocketEvents.ClosedGameRoom, this.onClosedGame$);
        this.socketService.bindToSubject(SocketEvents.LobbyNotification, this.onLobbyNotification$);
        this.setupGameStateSubscriptions();
    }

    private setupGameStateSubscriptions(): void {
        this.setupGameStateChangedSubscription();
        this.setupTurnStartingSubscription();
        this.setupGameStartedSubscription();
        this.setupGameReadySubscription();
        this.setupTurnStartedSubscription();
        this.setupCountdownInfoSubscription();
        this.setupPlayerMovedSubscription();
        this.setupPlayerAttackedSubscription();
        this.setupCombatInitializedSubscription();
        this.setupCombatInfoSubscription();
        this.setupCombatNextRoundSubscription();
        this.setupCombatCountdownInfoSubscription();
        this.setupCombatEndedSubscription();
        this.setupCombatFinalResultsSubscription();
        this.setupGameOverSubscription();
        this.setupMovesSubscription();
        this.setupDebugInfoSubscription();
        this.setupPlayerTeleportedSubscription();
        this.setupActionResultMessageSubscription();
        this.setupFlagTransferRequestedSubscription();
        this.setupFlagTransferredSubscription();
        this.setupFlagTransferRefusedSubscription();
        this.setupFlagDroppedSubscription();
    }

    private setupGameStateChangedSubscription(): void {
        this.socketService.subscribe(SocketEvents.GameStateChanged, (data: GameStateChangedPayload) => {
            this.gameStore.preserveTurnOrderAndSetGame(data.game);
            this.gameCtfService.onMovementBlocked();
            this.onGameStateChanged$.next(data);
        });
    }

    private setupFlagTransferRequestedSubscription(): void {
        this.socketService.subscribe(SocketEvents.FlagTransferRequested, (data: FlagTransferRequestedPayload) => {
            this.gameCtfService.onFlagTransferRequested(data);
        });
    }

    private setupFlagTransferredSubscription(): void {
        this.socketService.subscribe(SocketEvents.FlagTransferred, (data: FlagTransferredPayload) => {
            this.gameCtfService.onFlagTransferred(data);
        });
    }

    private setupFlagTransferRefusedSubscription(): void {
        this.socketService.subscribe(SocketEvents.FlagTransferRefused, () => {
            this.gameCtfService.onFlagTransferRefused();
        });
    }

    private setupFlagDroppedSubscription(): void {
        this.socketService.subscribe(SocketEvents.FlagDropped, (data: FlagDroppedPayload) => {
            this.gameCtfService.onFlagDropped(data);
        });
    }

    private setupTurnStartingSubscription(): void {
        this.socketService.subscribe(SocketEvents.TurnStarting, (data: TurnStartingPayload) => {
            this.gameStore.setCurrentTurnPlayerId(data.playerInTurnId);
            this.onTurnStarting$.next(data);
        });
    }

    private setupGameStartedSubscription(): void {
        this.socketService.subscribe(SocketEvents.GameStarting, (data: GameStartedPayload) => {
            this.gameStore.setGame(data.initialGame);
            this.onGameStarted$.next();
        });
    }

    private setupGameReadySubscription(): void {
        this.socketService.subscribe(SocketEvents.GameStarted, () => {
            this.onGameReady$.next();
        });
    }

    private setupTurnStartedSubscription(): void {
        this.socketService.subscribe(SocketEvents.TurnStarted, (data: TurnStartedPayload) => {
            this.gameStore.setCurrentTurnPlayerId(data.currentTurnPlayerId);
            this.onTurnStarted$.next(data);
        });
    }

    private setupCountdownInfoSubscription(): void {
        this.socketService.subscribe(SocketEvents.CountdownInfo, (data: CountdownInfoPayload) => {
            this.gameStore.setCountdownValue(data.countdown);
        });
    }

    private setupDebugInfoSubscription(): void {
        this.socketService.subscribe(SocketEvents.DebugInfo, (data: DebugInfoPayload) => {
            this.gameStore.setDebugMode(data.isDebugActive);
        });
    }

    private setupPlayerTeleportedSubscription(): void {
        this.socketService.subscribe(SocketEvents.PlayerTeleported, (data: PlayerTeleportedPayload) => {
            this.gameStore.updatePlayers(data.players);
        });
    }

    private setupActionResultMessageSubscription(): void {
        this.socketService.bindToSubject(SocketEvents.ActionResultMessage, this.onActionResultMessage$);
    }

    private setupPlayerMovedSubscription(): void {
        this.socketService.subscribe(SocketEvents.PlayerMoved, (data: PlayerMovedPayload) => {
            this.gameStore.updatePlayers(data.players);
        });
    }

    private setupMovesSubscription(): void {
        this.socketService.subscribe(SocketEvents.Moves, (data: MovesPayload) => {
            this.gameStore.setAvailableMoves(data.moves);
        });
    }

    private setupPlayerAttackedSubscription(): void {
        this.socketService.subscribe(SocketEvents.PlayerAttacked, (data: PlayerAttackedPayload) => {
            this.gameStore.updatePlayers(data.players);
        });
    }

    private setupCombatInitializedSubscription(): void {
        this.socketService.subscribe(SocketEvents.CombatInitialized, (data: CombatInitializedPayload) => {
            this.gameStore.setCombatActive(true);
            this.gameStore.clearCombatInfo();
            this.gameStore.setPlayersInCombat(data.playersInCombat);
        });
    }

    private setupCombatInfoSubscription(): void {
        this.socketService.subscribe(SocketEvents.CombatInfo, (data: CombatInfoPayload) => {
            this.gameStore.setCombatInfo(data);
        });
    }

    private setupCombatNextRoundSubscription(): void {
        this.socketService.bindToSubject(SocketEvents.CombatNextRound, this.onCombatNextRound$);
    }

    private setupCombatCountdownInfoSubscription(): void {
        this.socketService.subscribe(SocketEvents.CombatCountdownInfo, (data: CombatCountdownInfoPayload) => {
            this.gameStore.setCombatCountdownValue(data.countdown);
        });
    }

    private setupCombatEndedSubscription(): void {
        this.socketService.subscribe(SocketEvents.CombatEnded, () => {
            this.gameStore.setCombatActive(false);
            this.gameStore.clearCombatInfo();
            this.gameStore.clearPlayersInCombat();
            this.gameStore.resetCombatCountdown();
        });
        this.socketService.bindToSubject(SocketEvents.CombatEnded, this.onCombatEnded$);
    }

    private setupCombatFinalResultsSubscription(): void {
        this.socketService.bindToSubject(SocketEvents.CombatFinalResults, this.onCombatFinalResults$);
    }

    private setupGameOverSubscription(): void {
        this.socketService.subscribe(SocketEvents.GameOver, (data: GameOverPayload) => {
            if (data.endedAtMs) {
                this.gameStore.setEndedAtMs(data.endedAtMs);
            }
            this.onGameOver$.next(data);
        });
    }
}
