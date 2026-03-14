import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { PLAYER_GAVE_UP_MESSAGE } from '@app/constants/game-page.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerAttackPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import {
    InternalGiveUpPayload,
    InternalEndTurnPayload,
    InternalSetDebugModePayload,
    InternalTeleportPayload,
} from '@app/model/schema/events/domain-event-payloads.interface';
import { StartGamePayloadDto } from '@app/model/dto/socket/socket-game-start.payload.dto';
import { GameStoreService } from '@app/services/game/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnManagerService } from '@app/services/turn-manager/turn-manager.service';
import { getStartingPositions } from '@app/utils/location-helper.util';
import { BATTLES_WON_VICTORY_THRESHOLD, MOVEMENTS, RANDOMIZING_FACTOR, TILE_MOVEMENT_COST } from '@common/constants';
import { TurnState } from '@common/enum/turn-state.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { MapObject } from '@common/interface/tile.interface';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

// AI Declaration: Some of the player leave state bugs were debugged and fixed with the help of AI.

interface PathQueueNode {
    cost: number;
    position: Coordinate;
}

interface BFSState {
    costMap: number[][];
    queue: PathQueueNode[];
}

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
        const currentPlayer = this.findPlayerById(currentPlayerId, game);
        if (!currentPlayer) return;

        const newMoves = this.computeReachableTiles(game, currentPlayer);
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
        const player = this.findPlayerById(data.playerId, game);

        if (!player || !player.state.remainingMoves || !this.isInTurn(data.playerId, game)) return;

        const movement = MOVEMENTS[data.direction];
        const newPos = { x: player.state.position.x + movement.x, y: player.state.position.y + movement.y };

        const reachableTiles = this.computeReachableTiles(game, player);
        if (!reachableTiles.some((tile) => tile.x === newPos.x && tile.y === newPos.y)) return;

        player.state.position = newPos;
        player.state.remainingMoves--;
        const newMoves = this.computeReachableTiles(game, player);
        this.socketEmitService.emitPlayerMoved(data.gameId, { players: game.players });
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, data.playerId);
        this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        if (player.state.remainingMoves === 0) {
            this.endTurn(game, data.playerId);
        }

        await this.updatePlayer(player, game);
    }

    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    public async playerAttack(data: PlayerAttackPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const attacker = this.findPlayerById(data.playerId, game);

        if (!attacker || !this.isInTurn(data.playerId, game) || !attacker.state.remainingActions) return;

        const targetPos = {
            x: attacker.state.position.x + MOVEMENTS[data.direction].x,
            y: attacker.state.position.y + MOVEMENTS[data.direction].y,
        };
        const targetPlayer = this.getTarget(attacker, targetPos, game);

        if (!targetPlayer) return;

        attacker.state.numberOfBattlesWon++;
        attacker.state.remainingActions--;
        targetPlayer.state.position = targetPlayer.state.startingPoint;

        await Promise.all([this.updatePlayer(attacker, game), this.updatePlayer(targetPlayer, game)]);

        const newMoves = this.computeReachableTiles(game, attacker);
        this.socketEmitService.emitPlayerAttacked(data.gameId, { players: game.players });

        if (attacker.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            this.cleanupGame(data.gameId);
            this.socketEmitService.emitGameOver(data.gameId, { winnerPlayerId: attacker.id });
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

        const requester = this.findPlayerById(requesterInfo.playerId, game);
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

    @OnEvent(DomainEvents.Teleport, { async: true })
    public async teleport(data: InternalTeleportPayload): Promise<void> {
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!requesterInfo || requesterInfo.playerId !== data.playerId) return;
        if (requesterInfo.gameId !== data.gameId) return;

        const game = await this.gameStoreService.getGame(data.gameId);
        if (!game.debugMode) return;

        const player = this.findPlayerById(requesterInfo.playerId, game);
        if (!player || !this.isInTurn(player.id, game)) return;
        if (!this.isFreeTerrainTile(data.destination, game)) return;

        player.state.position = { ...data.destination };
        const newMoves = this.computeReachableTiles(game, player);
        await this.updatePlayer(player, game);
        this.socketEmitService.emitPlayerTeleported(data.gameId, {
            players: game.players,
            moves: newMoves,
            teleportedPlayerId: player.id,
        });
    }

    @OnEvent(DomainEvents.SetDebugMode, ON_EVENT_OPTIONS)
    public async setDebugMode(data: InternalSetDebugModePayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const socketPlayerInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!socketPlayerInfo || socketPlayerInfo.gameId !== data.gameId) return;

        const player = this.findPlayerById(socketPlayerInfo.playerId, game);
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

    private findPlayerById(playerId: string, game: Game): Player | null {
        return game.players.find((p) => p.id === playerId) || null;
    }

    private findPlayerByPosition(position: Coordinate, game: Game): Player | null {
        return game.players.find((p) => !p.state.hasLeftGame && p.state.position.x === position.x && p.state.position.y === position.y) || null;
    }

    private async updatePlayer(player: Player, game: Game): Promise<void> {
        game.players = game.players.map((p) => (p.id === player.id ? player : p));
        await this.gameStoreService.updateGame(game);
    }

    private getTarget(attacker: Player, targetLocation: Coordinate, game: Game): Player | null {
        const targetPlayer = this.findPlayerByPosition(targetLocation, game);
        if (!targetPlayer || targetPlayer.id === attacker.id) return null;
        const attackDirection: Coordinate = {
            x: targetLocation.x - attacker.state.position.x,
            y: targetLocation.y - attacker.state.position.y,
        };
        if (Object.values(MOVEMENTS).some((movement) => movement.x === attackDirection.x && movement.y === attackDirection.y)) return targetPlayer;
        return null;
    }

    private startTurn(game: Game): void {
        if (!this.resetCurrentTurnResources(game)) return;

        this.turnManagers.get(game.id)?.startTurn();
    }

    private async resetCurrentTurnResources(game: Game): Promise<boolean> {
        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        const currentPlayer = this.findPlayerById(currentPlayerId, game);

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

    private isFreeTerrainTile(position: Coordinate, game: Game): boolean {
        const tiles = game.gameMap.tiles;

        const rows = tiles.length;
        const cols = tiles[0].length;
        if (this.isOutOfBounds(position, rows, cols)) return false;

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

    // AI use declaration, implement Dijkstra's algorithm with a cost map to find the list
    // of reachable tiles during a player's turn

    // AI was also used to break down the initial computeReachableTiles method
    // into many more smaller components

    private initializeCostMap(rows: number, cols: number, start: Coordinate): number[][] {
        const costMap: number[][] = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
        costMap[start.x][start.y] = 0;
        return costMap;
    }

    private isOutOfBounds(neighbor: Coordinate, rows: number, cols: number): boolean {
        const isOutOfHorizontalBounds = neighbor.x < 0 || neighbor.x >= rows;
        const isOutOfVerticalBounds = neighbor.y < 0 || neighbor.y >= cols;
        return isOutOfHorizontalBounds || isOutOfVerticalBounds;
    }

    private isTileBlocked(neighbor: Coordinate, game: Game, player: Player): boolean {
        const tile = game.gameMap.tiles[neighbor.x][neighbor.y];
        if (this.isImpassableTerrain(tile.terrainType)) return true;
        return this.isTileOccupied(neighbor, game.players, player.id);
    }

    private processNeighbors(node: PathQueueNode, game: Game, player: Player, bfsState: BFSState): void {
        const { cost, position } = node;
        const rows = game.gameMap.tiles.length;
        const cols = game.gameMap.tiles[0].length;

        for (const direction of Object.values(MOVEMENTS)) {
            const neighbor: Coordinate = { x: position.x + direction.x, y: position.y + direction.y };

            if (this.isOutOfBounds(neighbor, rows, cols)) continue;
            if (this.isTileBlocked(neighbor, game, player)) continue;

            const newCost = cost + this.getCost(game, neighbor);
            if (newCost <= player.state.remainingMoves && newCost < bfsState.costMap[neighbor.x][neighbor.y]) {
                bfsState.costMap[neighbor.x][neighbor.y] = newCost;
                bfsState.queue.push({ cost: newCost, position: neighbor });
            }
        }
    }

    private computeReachableTiles(game: Game, player: Player): Coordinate[] {
        const start = player.state.position;
        const tiles = game.gameMap.tiles;
        const bfsState: BFSState = {
            costMap: this.initializeCostMap(tiles.length, tiles[0].length, start),
            queue: [{ cost: 0, position: start }],
        };
        const reachableTiles: Coordinate[] = [];

        while (bfsState.queue.length > 0) {
            bfsState.queue.sort((a, b) => a.cost - b.cost);
            const node = bfsState.queue.shift();
            if (!node) break;

            const { cost, position } = node;
            if (cost > bfsState.costMap[position.x][position.y]) continue;
            if (!(position.x === start.x && position.y === start.y)) reachableTiles.push({ ...position });

            this.processNeighbors(node, game, player, bfsState);
        }

        return reachableTiles;
    }

    private getCost(game: Game, coordinate: Coordinate): number {
        return TILE_MOVEMENT_COST[game.gameMap.tiles[coordinate.x][coordinate.y].terrainType];
    }
}
