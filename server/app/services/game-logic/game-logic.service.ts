import { DomainEvents } from '@app/enum/domain-events.enum';
import { GetMovesPayloadDto, GetTileInfoPayloadDto } from '@app/model/dto/socket/socket-game-info-request.payload.dto';
import { PlayerMovePayloadDto, PlayerAttackPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameInteractionPayloadDto } from '@app/model/dto/socket/socket-game-interaction.payload.dto';

import { GameStoreService } from '@app/services/game/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnManagerService } from '@app/services/turn-manager/turn-manager.service';
import { getStartingPositions } from '@app/utils/location-helper.util';
import { MOVEMENTS, RANDOM_PLAYER_SORTING_FACTOR, TILE_MOVEMENT_COST, BATTLES_VICTORY_THRESHOLD } from '@common/constants';
import { TurnState } from '@common/enum/turn-state.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { TileInfo } from '@common/interface/tile-info.interface';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { DebugState } from '@common/enum/debug-state.enum';

interface PathQueueNode {
    cost: number;
    position: Coordinate;
}

@Injectable()
export class GameLogicService {
    private turnManagers = new Map<string, TurnManagerService>();

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    async startGame(gameId: string): Promise<void> {
        this.socketEmitService.emitGameStarted(gameId);
        const game = await this.gameStoreService.getGame(gameId);

        const timer = new TurnManagerService(gameId, this.socketEmitService);
        this.turnManagers.set(gameId, timer);

        timer.phase$.subscribe((phase) => {
            this.socketEmitService.emitTurnInfo(gameId, { playerInTurnId: game.turnOrder[game.currentPlayerIndex], turnState: phase });
            if (phase === TurnState.Ended) {
                game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
                this.startTurn(game);
            }
        });

        this.initializeTurnOrder(game);
        this.assignStartingPositions(game);
        this.startTurn(game);
    }

    @OnEvent(DomainEvents.StartGame, { async: true })
    async handleStartGame(data: GameInteractionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        if (game.players.find((p) => p.id === data.playerId).isHost) {
            await this.startGame(data.gameId);
        }
    }

    @OnEvent(DomainEvents.PlayerMove, { async: true })
    async playerMove(data: PlayerMovePayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const player = game.players.find((p) => p.id === data.playerId);
        if (!player || !player.state.remainingMoves || !this.isInTurn(data.playerId, game)) return;

        const movement = MOVEMENTS[data.direction];
        const newPos = { x: player.state.position.x + movement.x, y: player.state.position.y + movement.y };
        if (this.computeReachableTiles(game, player).includes(newPos)) {
            player.state.position = newPos;
            player.state.remainingMoves--;
            this.socketEmitService.emitPlayerMoved(data.gameId, { playerMovedId: player.id });
            if (player.state.remainingMoves === 0) {
                game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
                this.startTurn(game);
            }
        }
    }

    @OnEvent(DomainEvents.PlayerAttack, { async: true })
    async playerAttack(data: PlayerAttackPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const attacker = game.players.find((p) => p.id === data.playerId);
        if (!attacker) return;
        const targetPlayer = this.getTarget(attacker, MOVEMENTS[data.direction], game);
        if (!targetPlayer) return;
        attacker.state.numberOfBattlesWon++;
        this.socketEmitService.emitPlayerAttacked(data.gameId, { playerAtackerId: attacker.id, playerAttackedId: targetPlayer.id });
        targetPlayer.state.position = targetPlayer.state.startingPoint;
        if (attacker.state.numberOfBattlesWon >= BATTLES_VICTORY_THRESHOLD) {
            this.socketEmitService.emitGameOver(data.gameId, { winnerPlayerId: attacker.id });
        }
    }

    @OnEvent(DomainEvents.EndTurn, { async: true })
    async endTurn(data: GameInteractionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        if (!this.isInTurn(data.playerId, game)) return;
        game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
        this.startTurn(game);
    }

    @OnEvent(DomainEvents.GiveUp, { async: true })
    async giveUp(data: GameInteractionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);

        if (game.turnOrder[game.currentPlayerIndex] === data.playerId) {
            game.currentPlayerIndex = game.currentPlayerIndex % game.players.length;
        }

        this.turnManagers.get(data.gameId).endTurn();
        game.turnOrder = game.turnOrder.filter((id) => id !== data.playerId);
        await this.gameStoreService.updateGame(game);

        const remainingPlayersCount = await this.gameStoreService.removePlayerFromGame(data.playerId, data.gameId);

        if (remainingPlayersCount === 1) {
            this.turnManagers.get(data.gameId).endTurn();
            this.socketEmitService.emitGameOver(data.gameId, { winnerPlayerId: game.turnOrder[0] });
            return;
        }

        this.startTurn(game);
    }

    @OnEvent(DomainEvents.GetMoves, { async: true })
    async getMoves(data: GetMovesPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const player = game.players.find((p) => p.id === data.playerId);
        if (!player) return;
        this.socketEmitService.emitPossibleMoves(data.socketId, {
            moves: this.computeReachableTiles(game, player),
        });
    }

    @OnEvent(DomainEvents.GetTileInfo, { async: true })
    async getTileInfo(data: GetTileInfoPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const tile = game.gameMap.tiles[data.tileCoordinate.x][data.tileCoordinate.y];
        const occupyingPlayer = game.players.find(
            (player) => player.state.position.x === data.tileCoordinate.x && player.state.position.y === data.tileCoordinate.y,
        );
        this.socketEmitService.emitTileInfo(data.socketId, {
            tileInfo: {
                terrainType: tile.terrainType,
                player: occupyingPlayer || null,
            } as TileInfo,
        });
    }

    @OnEvent(DomainEvents.ToggleDebug, { async: true })
    async toggleDebug(data: GameInteractionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        if (!game.players.find((p) => p.id === data.playerId).isHost) return;
        game.debugMode = !game.debugMode;
        this.socketEmitService.emitDebugInfo(data.gameId, {
            hostPlayerId: data.playerId,
            debugState: game.debugMode ? DebugState.Active : DebugState.Inactive,
        });
    }

    private getTarget(attacker: Player, targetLocation: Coordinate, game: Game): Player | null {
        const targetPlayer = game.players.find(
            (player) => player.state.position?.x === targetLocation.x && player.state.position?.y === targetLocation.y,
        );
        if (!targetPlayer || targetPlayer.id === attacker.id) return null;
        const attackDirection: Coordinate = {
            x: targetLocation.x - attacker.state.position.x,
            y: targetLocation.y - attacker.state.position.y,
        };
        if (Object.values(MOVEMENTS).includes(attackDirection)) return targetPlayer;
        return null;
    }

    private startTurn(game: Game): void {
        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        const currentPlayer = game.players.find((p) => p.id === currentPlayerId);
        if (!currentPlayer) return;

        currentPlayer.state.remainingMoves = currentPlayer.stats.speed;

        this.turnManagers.get(game.id).startTurn();
    }

    private isInTurn(playerId: string, game: Game): boolean {
        return game.turnOrder[game.currentPlayerIndex] === playerId;
    }

    private initializeTurnOrder(game: Game): void {
        const sortedTurnOrder = [...game.players].sort((a, b) => {
            const speedDiff = b.stats.speed - a.stats.speed;
            return speedDiff !== 0 ? speedDiff : Math.random() - RANDOM_PLAYER_SORTING_FACTOR;
        });
        game.turnOrder = sortedTurnOrder.map((player) => player.id);
        game.currentPlayerIndex = 0;
    }

    private assignStartingPositions(game: Game): void {
        const availablePositions = getStartingPositions(game.gameMap);
        const shuffledPositions = availablePositions.sort(() => Math.random() - RANDOM_PLAYER_SORTING_FACTOR);

        for (let i = 0; i < game.players.length; i++) {
            game.players[i].state.startingPoint = shuffledPositions[i];
        }
    }

    // AI use declaration, implement Dijkstra's algorithm with a cost map to find the list
    // of reachable tiles during a player's turn
    private computeReachableTiles(game: Game, player: Player): Coordinate[] {
        const start = player.state.position;
        const remainingMoves = player.state.remainingMoves;
        const tiles = game.gameMap.tiles;
        const rows = tiles.length;
        const cols = tiles[0].length;

        // Just like we would with a graph, initialize the cost map with infinity everywhere except start
        const costMap: number[][] = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
        costMap[start.x][start.y] = 0;

        const queue: PathQueueNode[] = [{ cost: 0, position: start }];
        const reachableTiles: Coordinate[] = [];

        while (queue.length > 0) {
            queue.sort((a, b) => a.cost - b.cost);
            const node = queue.shift();
            if (!node) break;
            const { cost, position } = node;

            // Ignore the current tile in the queue if we already have a lower cost to get to that tile
            if (cost > costMap[position.x][position.y]) continue;

            if (!(position.x === start.x && position.y === start.y)) reachableTiles.push({ ...position });

            // Check up down left right
            for (const direction of Object.values(MOVEMENTS)) {
                const neighbor: Coordinate = { x: position.x + direction.x, y: position.y + direction.y };

                if (neighbor.x < 0 || neighbor.x >= rows || neighbor.y < 0 || neighbor.y >= cols) continue;

                const terrainCost = TILE_MOVEMENT_COST[tiles[neighbor.x][neighbor.y].terrainType];
                const isOccupied = game.players.some(
                    (occupyingPlayer) =>
                        occupyingPlayer.id !== player.id &&
                        occupyingPlayer.state.position?.x === neighbor.x &&
                        occupyingPlayer.state.position?.y === neighbor.y,
                );

                // terrainCost === -1 if wall
                if (terrainCost === -1 || isOccupied) continue;

                const newCost = cost + terrainCost;
                if (newCost <= remainingMoves && newCost < costMap[neighbor.x][neighbor.y]) {
                    costMap[neighbor.x][neighbor.y] = newCost;
                    queue.push({ cost: newCost, position: neighbor });
                }
            }
        }
        return reachableTiles;
    }
}
