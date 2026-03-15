import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { PLAYER_GAVE_UP_MESSAGE } from '@app/constants/game-page.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { StartGamePayloadDto } from '@app/model/dto/socket/socket-game-start.payload.dto';
import {
    InternalEndTurnPayload,
    InternalGiveUpPayload,
    InternalSetDebugModePayload,
    InternalTeleportPayload,
} from '@app/model/schema/events/domain-event-payloads.interface';
import { GameCombatReachabilityService } from '@app/services/game-combat/game-combat-reachability.service';
import { GameCombatTargetingService } from '@app/services/game-combat/game-combat-targeting.service';
import { GameStoreService } from '@app/services/game-store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnManagerService } from '@app/services/turn-manager/turn-manager.service';
import { getStartingPositions, isOutOfBounds } from '@app/utils/location-helper.util';
import { MOVEMENTS, RANDOMIZING_FACTOR, TILE_MOVEMENT_COST } from '@common/constants';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { TurnState } from '@common/enum/turn-state.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { MapObject } from '@common/interface/tile.interface';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';

// AI Declaration: Some of the player leave state bugs were debugged and fixed with the help of AI.

@Injectable()
export class GameLogicService {
    private turnManagers = new Map<string, TurnManagerService>();
    private logger = new Logger(GameLogicService.name);

    public constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
    ) {}

    @OnEvent(DomainEvents.StartGame, ON_EVENT_OPTIONS)
    public async startGame(data: StartGamePayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        game.isStarted = true;
        this.assignStartingPositions(game);
        await this.gameStoreService.updateGame(game);
        this.socketEmitService.emitGameStarted(data.gameId, { initialGame: game });
        this.logger.log(`Game ${data.gameId} has started.`);
        const timer = new TurnManagerService(data.gameId, this.socketEmitService);
        this.turnManagers.set(data.gameId, timer);

        timer.phase$.subscribe((phase) => this.handleTurnPhase(phase, data.gameId));
        this.startTurn(game);
    }

    private async handleTurnPhase(phase: TurnState, gameId: string): Promise<void> {
        let currentGame: Game;
        try {
            currentGame = await this.gameStoreService.getGame(gameId);
        } catch {
            this.cleanupGame(gameId);
            return;
        }

        switch (phase) {
            case TurnState.Starting:
                this.startingTurnPhase(currentGame);
                break;
            case TurnState.Active:
                this.activeTurnPhase(currentGame);
                break;
            case TurnState.Ended:
                await this.endingTurnPhase(currentGame);
                break;
        }
    }

    private startingTurnPhase(game: Game): void {
        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        const currentPlayer = GameCombatTargetingService.findPlayerById(currentPlayerId, game);
        if (!currentPlayer) return;

        const newMoves = GameCombatReachabilityService.computeReachableTiles(game, currentPlayer);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, currentPlayerId);
        this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        this.socketEmitService.emitTurnStarting(game.id, { playerInTurnId: currentPlayerId });
    }

    private activeTurnPhase(game: Game): void {
        const currentTurnPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (!currentTurnPlayerId) return;

        this.socketEmitService.emitTurnStarted(game.id, { currentTurnPlayerId });
    }

    private async endingTurnPhase(game: Game): Promise<void> {
        this.socketEmitService.emitTurnEnded(game.id);

        const currentTurnPlayerId = game.turnOrder[game.currentPlayerIndex];
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, currentTurnPlayerId);
        this.socketEmitService.emitMoves(socketId, { moves: [] });

        if (game.turnOrder.length === 0) {
            this.cleanupGame(game.id);
            return;
        }
        game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.turnOrder.length;
        if (!this.resetCurrentTurnResources(game)) {
            return;
        }
        await this.gameStoreService.updateGame(game);
        this.socketEmitService.emitUpdateGame({ game });
        this.turnManagers.get(game.id)?.startTurn();
    }

    @OnEvent(DomainEvents.PlayerMove, ON_EVENT_OPTIONS)
    public async playerMove(data: PlayerMovePayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const player = GameCombatTargetingService.findPlayerById(data.playerId, game);

        if (!player || !player.state.remainingMoves || !this.isInTurn(data.playerId, game)) return;

        const movement = MOVEMENTS[data.direction];
        const playerPosition = player.state.position;
        const newPos: Coordinate = { x: playerPosition.x + movement.x, y: playerPosition.y + movement.y };

        const reachableTiles = GameCombatReachabilityService.computeReachableTiles(game, player);
        if (!reachableTiles.some((tile) => tile.x === newPos.x && tile.y === newPos.y)) return;

        player.state.position = newPos;
        player.state.remainingMoves--;
        const newMoves = GameCombatReachabilityService.computeReachableTiles(game, player);
        this.socketEmitService.emitPlayerMoved(data.gameId, { players: game.players });
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, data.playerId);
        this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        await this.updatePlayer(player, game);
        if (player.state.remainingMoves === 0) {
            this.endTurn(game, data.playerId);
        }
    }

    @OnEvent(DomainEvents.EndTurn, ON_EVENT_OPTIONS)
    public async handleEndTurn(data: InternalEndTurnPayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);

        if (!requesterInfo) return;
        if (requesterInfo.gameId !== data.gameId) return;

        if (requesterInfo.playerId === data.playerId) {
            this.endTurn(game, data.playerId);
            return;
        }

        if (!game.debugMode) return;

        const requester = GameCombatTargetingService.findPlayerById(requesterInfo.playerId, game);
        if (!requester || !requester.isHost) return;

        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (currentPlayerId) this.endTurn(game, currentPlayerId);
    }

    @OnEvent(DomainEvents.GiveUp, ON_EVENT_OPTIONS)
    public async giveUp(data: InternalGiveUpPayload): Promise<void> {
        if (data.alreadyRemoved) {
            if (data.wasCurrentPlayer) {
                this.turnManagers.get(data.gameId)?.endTurn();
            }
            return;
        }

        const socketId = this.playerService.getSocketIdFromPlayerId(data.gameId, data.playerId);
        if (!socketId) return;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        const leavingPlayerTurnIndex = game.turnOrder.indexOf(data.playerId);
        const wasCurrentPlayer = leavingPlayerTurnIndex === game.currentPlayerIndex;

        this.socketEmitService.emitClosedGameRoom(socketId, game.id, { reason: PLAYER_GAVE_UP_MESSAGE });
        await this.gameStoreService.removePlayerFromGame(data.gameId, data.playerId, socketId);

        if (game.turnOrder.length <= 1) {
            this.cleanupGame(data.gameId);
            this.socketEmitService.emitGameCancelled(data.gameId);
            return;
        }

        this.socketEmitService.emitPlayerLeft(data.gameId, { leavingPlayerId: data.playerId });

        if (wasCurrentPlayer) {
            game.currentPlayerIndex = game.currentPlayerIndex % game.turnOrder.length;
            await this.gameStoreService.updateGame(game);
            this.turnManagers.get(data.gameId).endTurn();
        }
    }

    @OnEvent(DomainEvents.Teleport, ON_EVENT_OPTIONS)
    public async teleport(data: InternalTeleportPayload): Promise<void> {
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!requesterInfo || requesterInfo.playerId !== data.playerId) return;
        if (requesterInfo.gameId !== data.gameId) return;

        const game = await this.gameStoreService.getGame(data.gameId);
        if (!game.debugMode) return;

        const player = GameCombatTargetingService.findPlayerById(requesterInfo.playerId, game);
        if (!player || !this.isInTurn(player.id, game)) return;
        if (!this.isTerrainTileFree(data.destination, game)) return;

        player.state.position = { ...data.destination };
        const newMoves = GameCombatReachabilityService.computeReachableTiles(game, player);
        await this.updatePlayer(player, game);
        this.socketEmitService.emitPlayerTeleported(data.gameId, {
            players: game.players,
            teleportedPlayerId: player.id,
        });
        this.socketEmitService.emitMoves(data.socketId, { moves: newMoves });
    }

    @OnEvent(DomainEvents.SetDebugMode, ON_EVENT_OPTIONS)
    public async setDebugMode(data: InternalSetDebugModePayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const socketPlayerInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!socketPlayerInfo || socketPlayerInfo.gameId !== data.gameId) return;

        const player = GameCombatTargetingService.findPlayerById(socketPlayerInfo.playerId, game);
        if (!player || !player.isHost) return;

        game.debugMode = data.debugMode;
        await this.gameStoreService.updateGame(game);
        this.socketEmitService.emitDebugInfo(data.gameId, {
            isDebugActive: game.debugMode,
        });
    }

    private cleanupGame(gameId: string): void {
        this.turnManagers.get(gameId)?.destroy();
        this.turnManagers.delete(gameId);
    }

    private async updatePlayer(player: Player, game: Game): Promise<void> {
        game.players = game.players.map((p) => (p.id === player.id ? player : p));
        await this.gameStoreService.updateGame(game);
    }

    private async resetCurrentTurnResources(game: Game): Promise<boolean> {
        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        const currentPlayer = GameCombatTargetingService.findPlayerById(currentPlayerId, game);

        if (!currentPlayer) return false;

        currentPlayer.state.remainingMoves = currentPlayer.stats.speed;
        currentPlayer.state.remainingActions = 1;

        await this.gameStoreService.updateGame(game);

        this.turnManagers.get(game.id).startTurn();
        return true;
    }

    private endTurn(game: Game, playerId: string): void {
        if (!this.isInTurn(playerId, game)) return;

        this.turnManagers.get(game.id).endTurn();
    }

    private isInTurn(playerId: string, game: Game): boolean {
        return game.turnOrder[game.currentPlayerIndex] === playerId;
    }

    private startTurn(game: Game): void {
        if (!this.resetCurrentTurnResources(game)) return;

        this.turnManagers.get(game.id)?.startTurn();
    }

    private isTerrainTileFree(position: Coordinate, game: Game): boolean {
        const tiles = game.gameMap.tiles;

        const rows = tiles.length;
        const cols = tiles[0].length;
        if (isOutOfBounds(position, rows, cols)) return false;

        const tile = tiles[position.x][position.y];
        if (!tile) return false;
        if (this.isImpassableObject(tile.object)) return false;
        if (this.isImpassableTerrain(tile.terrainType)) return false;

        return !this.isTileOccupied(position, game.players);
    }

    private isImpassableTerrain(terrain: MapTerrainType): boolean {
        return TILE_MOVEMENT_COST[terrain] === -1;
    }

    private isImpassableObject(mapObject?: MapObject): boolean {
        return !!mapObject;
    }

    private isTileOccupied(position: Coordinate, players: Player[], excludePlayerId?: string): boolean {
        return players.some((player) => {
            const isExcluded = player.id === excludePlayerId;
            const hasLeft = player.state.hasLeftGame;

            return !isExcluded && !hasLeft && this.isPlayerAtPosition(player, position);
        });
    }

    private isPlayerAtPosition(player: Player, position: Coordinate): boolean {
        const playerPosition = player.state.position;

        return playerPosition?.x === position.x && playerPosition?.y === position.y;
    }

    private assignStartingPositions(game: Game): void {
        const availablePositions = getStartingPositions(game.gameMap);
        const shuffledPositions = availablePositions.sort(() => Math.random() - RANDOMIZING_FACTOR);

        for (let i = 0; i < game.players.length; i++) {
            game.players[i].state.startingPoint = shuffledPositions[i];
            game.players[i].state.position = { ...shuffledPositions[i] };
        }
    }
}
