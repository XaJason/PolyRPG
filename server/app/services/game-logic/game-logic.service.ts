import { DomainEvents } from '@app/enum/domain-events.enum';
import {
    EndTurnPayloadDto,
    GetPossibleMovesPayloadDto,
    GetTileInfoPayloadDto,
    PlayerActionPayloadDto,
    StartGamePayloadDto,
} from '@app/model/dto/socket/socket-game.payload.dto';
import { GameStoreService } from '@app/services/game/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TimeService } from '@app/services/time/time.service';
import { getStartingPositions } from '@app/utils/location-helper.util';
import { MOVEMENTS, RANDOM_PLAYER_SORTING_FACTOR, TILE_MOVEMENT_COST } from '@common/constants';
import { TurnState } from '@common/enum/turn-state.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { TileInfo } from '@common/interface/tile-info.interface';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { filter } from 'rxjs/internal/operators/filter';
import { Subscription } from 'rxjs/internal/Subscription';

interface PathQueueNode {
    cost: number;
    position: Coordinate;
}

@Injectable()
export class GameLogicService {
    private turnSubscription: Subscription;

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly timeService: TimeService,
    ) {
        this.turnSubscription = this.timeService.phase$.pipe(filter((phase) => phase === TurnState.Ended)).subscribe(() => this.nextTurn());
    }

    async startGame(gameId: string): Promise<void> {
        const game = await this.gameStoreService.getGame(gameId);
        this.initializeTurnOrder(game);
        this.assignStartingPositions(game);
        this.startTurn(game);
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

    @OnEvent(DomainEvents.StartGame, { async: true })
    async handleStartGame(data: StartGamePayloadDto): Promise<void> {
        await this.startGame(data.gameId);
    }

    @OnEvent(DomainEvents.PlayerMove, { async: true })
    async playerMove(data: PlayerActionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const player = game.players.find((p) => p.id === data.playerId);
        if (!player || !player.state.remainingMoves || !this.isInTurn(data.playerId, game)) return;

        const movement = MOVEMENTS[data.direction];
        const newPos = { x: player.state.position.x + movement.x, y: player.state.position.y + movement.y };
        if (this.computeReachableTiles(game, player).includes(newPos)) {
            player.state.position = newPos;
            player.state.remainingMoves--;
        }
    }

    @OnEvent(DomainEvents.EndTurn, { async: true })
    async endTurn(data: EndTurnPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        if (!this.isInTurn(data.playerId, game)) return;
        game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
    }

    @OnEvent(DomainEvents.GetTileInfo, { async: true })
    async getTileInfo(data: GetTileInfoPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const tile = game.gameMap.tiles[data.tileCoordinate.x][data.tileCoordinate.y];
        const occupyingPlayer = game.players.find(
            (player) => player.state.position.x === data.tileCoordinate.x && player.state.position.y === data.tileCoordinate.y,
        );
        this.socketEmitService.emitTileInfo(data.socketId, {
            info: {
                terrainType: tile.terrainType,
                player: occupyingPlayer || null,
            } as TileInfo,
        });
    }

    @OnEvent(DomainEvents.PlayerAttack, { async: true })
    async playerAttack(data: PlayerActionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const attacker = game.players.find((p) => p.id === data.playerId);
        if (!attacker) return;
        const targetPlayer = this.getTarget(attacker, MOVEMENTS[data.direction], game);
        if (!targetPlayer) return;
        attacker.state.numberOfBattlesWon++;
        targetPlayer.state.position = targetPlayer.state.startingPoint;
    }

    @OnEvent(DomainEvents.GetMoves, { async: true })
    async getPossibleMoves(data: GetPossibleMovesPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const player = game.players.find((p) => p.id === data.playerId);
        if (!player) return;
        this.socketEmitService.emitPossibleMoves(data.socketId, {
            moves: this.computeReachableTiles(game, player),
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

        this.timeService.startTurn();
    }

    private isInTurn(playerId: string, game: Game): boolean {
        return game.turnOrder[game.currentPlayerIndex] === playerId;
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
