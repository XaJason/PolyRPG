import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerAttackPayloadDto, InitializeCombatPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { ChoosePosturePayloadDto } from '@app/model/dto/socket/socket-game-choose-posture.payload.dto';
import { NextCombatTurnPayloadDto } from '@app/model/dto/socket/socket-game-next-turn.payload.dto';
import { InternalEndTurnPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { findRespawnPosition } from '@app/services/game/combat/respawn/game-combat-respawn.utils';
import { resolveCombatTarget } from '@app/services/game/combat/targeting/game-combat-targeting.utils';
import { computeReachableTiles } from '@app/services/game/movement/reachability/game-movement-reachability.utils';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { hasUsableAction } from '@app/services/game/shared/game-turn-action.utils';
import { GameLogicService } from '@app/services/game/logic/game-logic.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { MOVEMENTS } from '@common/constants';
import { POSTURE_SELECTION_TIMEOUT_DELAY, SECOND_INTERVAL_MS } from '@app/constants/game-combat.constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { CombatPosture } from '@common/enum/combat-posture.enum';

interface PostureSelectionContext {
    playersInCombat: [string, string];
    attackerPosture: CombatPosture;
    attackedPosture: CombatPosture;
    isReadyForNext: boolean;
    resolve: (() => void) | null;
}

@Injectable()
export class GameCombatService {
    private readonly logger = new Logger(GameCombatService.name);
    private postureSelectionContexts = new Map<string, PostureSelectionContext>();

    // We're allowing this constructor to have many parameters. Since this service acts as the orchestrator
    // for the game logic and we've done a lot of refactoring into different services to augment modularity,
    // reduce file size and follow good class responsability practices, this is necessary
    // eslint-disable-next-line max-params
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly playerService: PlayerService,
        private readonly gameLogicService: GameLogicService,
    ) {}

    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    async playerAttack(data: PlayerAttackPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const attacker = findPlayerById(data.playerId, game);

        if (this.cannotAttack(attacker, data.playerId, game)) return;

        const targetPlayer = this.resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;

        this.applyAttackConsequences(attacker, targetPlayer, game);
        await this.gameStoreService.updateGame(game);
        await this.emitAttackUpdates(data.gameId, game, attacker, targetPlayer);
    }

    @OnEvent(DomainEvents.InitializeCombat, ON_EVENT_OPTIONS)
    async initializeCombat(data: InitializeCombatPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const attacker = findPlayerById(data.playerId, game);

        if (this.cannotAttack(attacker, data.playerId, game)) return;

        const targetPlayer = this.resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;

        this.gameLogicService.pauseTurn(data.gameId);

        const context = this.postureSelectionContexts.get(data.gameId);

        context.playersInCombat = [data.playerId, targetPlayer.id];
        context.isReadyForNext = true;
        let isCombatOver = false;

        while (!isCombatOver) {
            while (!context.isReadyForNext) {
                // Wait for client ack
            }

            context.attackerPosture = null;
            context.attackedPosture = null;

            await this.waitForPosturesOrTimeout(data.gameId);
            // Logic
            context.isReadyForNext = false;
            if (1 === 1) {
                isCombatOver = true;
            }
        }
    }

    @OnEvent(DomainEvents.ChoosePosture, ON_EVENT_OPTIONS)
    choosePosture(data: ChoosePosturePayloadDto): void {
        const context = this.postureSelectionContexts.get(data.gameId);
        if (data.playerId === context.playersInCombat[0]) {
            context.attackerPosture = data.posture;
        } else {
            context.attackedPosture = data.posture;
        }
        if (context.attackerPosture && context.attackedPosture) {
            context.resolve?.();
        }
    }

    @OnEvent(DomainEvents.NextCombatTurn, ON_EVENT_OPTIONS)
    nextCombatTurn(data: NextCombatTurnPayloadDto): void {
        const context = this.postureSelectionContexts.get(data.gameId);
        context.isReadyForNext = true;
    }

    private waitForPosturesOrTimeout(gameId: string): Promise<void> {
        return new Promise<void>((resolve) => {
            let remaining = POSTURE_SELECTION_TIMEOUT_DELAY;

            const players = this.postureSelectionContexts.get(gameId).playersInCombat;
            const socketIds: string[] = [
                this.playerService.getSocketIdFromPlayerId(gameId, players[0]),
                this.playerService.getSocketIdFromPlayerId(gameId, players[1]),
            ];

            const interval = setInterval(() => {
                remaining--;
                this.socketEmitService.emitCombatCountdownInfo(socketIds, { countdown: remaining });

                if (remaining <= 0) {
                    clearInterval(interval);
                    resolve();
                }
            }, SECOND_INTERVAL_MS);

            this.postureSelectionContexts.get(gameId).resolve = () => {
                clearInterval(interval);
                resolve();
            };
        });
    }

    private cannotAttack(attacker: Player | null, playerId: string, game: Game): boolean {
        if (!attacker) return true;
        if (!isPlayerInTurn(playerId, game)) return true;
        return !attacker.state.remainingActions;
    }

    private resolveTargetPlayer(attacker: Player, direction: PlayerAttackPayloadDto['direction'], game: Game): Player | null {
        const targetPos: Coordinate = {
            x: attacker.state.position.x + MOVEMENTS[direction].x,
            y: attacker.state.position.y + MOVEMENTS[direction].y,
        };

        return resolveCombatTarget(attacker, targetPos, game);
    }

    private applyAttackConsequences(attacker: Player, targetPlayer: Player, game: Game): void {
        attacker.state.numberOfBattlesWon++;
        attacker.state.remainingActions--;
        targetPlayer.state.position = findRespawnPosition(targetPlayer, game);
    }

    private async emitAttackUpdates(gameId: string, game: Game, attacker: Player, targetPlayer: Player): Promise<void> {
        const newMoves = computeReachableTiles(game, attacker);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, attacker.id);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }
        this.socketEmitService.emitPlayerAttacked(gameId, { players: game.players });

        if (isPlayerInTurn(targetPlayer.id, game)) {
            this.emitInternalEndTurn(gameId, targetPlayer.id);
        }

        if (isPlayerInTurn(attacker.id, game) && newMoves.length === 0 && !hasUsableAction(game, attacker)) {
            this.emitInternalEndTurn(gameId, attacker.id);
        }

        if (attacker.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            this.socketEmitService.emitGameOver(gameId, { winnerPlayerId: attacker.id });
            this.gameStoreService.clearFinishedGame(gameId);
        }
    }

    private emitInternalEndTurn(gameId: string, playerId: string): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(gameId, playerId);
        if (!socketId) return;

        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.EndTurn, {
            gameId,
            playerId,
            socketId,
        } as InternalEndTurnPayload);
    }
}
