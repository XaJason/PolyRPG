import { InternalEndTurnPayload, InternalSanctuaryInteractionPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import {
    DOUBLE_OR_NOTHING_SUCCESS_RATE,
    SANCTUARY_COMBAT_BONUS_PER_STACK,
    SANCTUARY_COMBAT_BONUS_TURNS,
    SANCTUARY_COOLDOWN_TURNS,
    SANCTUARY_HEAL_PER_STACK,
    SANCTUARY_INTERACTION_ACTION_COST,
    buildCombatSanctuaryInteractionMessage,
    buildHealthSanctuaryInteractionMessage,
} from '@app/constants/game-sanctuary.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { getSanctuaryCoordinates } from '@app/utils/game-map-validation.utils';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { getTargetPosition, isOutOfBounds } from '@app/utils/game/game-movement.utils';
import { findPlayerById, isPlayerInTurn } from '@app/utils/game/game-player-query.utils';
import { markSanctuaryUsed } from '@app/utils/game/game-stats-tracker.utils';
import { hasUsableAction } from '@app/utils/game/game-turn-action.utils';
import { Direction } from '@common/enum/direction.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { SanctuaryInteractionPayload } from '@common/interface/socket-emit-payloads.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

type SanctuaryType = MapObjectType.CombatSanctuary | MapObjectType.HealthSanctuary;

interface SanctuaryInteractionInfo {
    game: Game;
    player: Player;
    sanctuaryType: SanctuaryType;
}

@Injectable()
export class GameSanctuaryService {
    private readonly logger = new Logger(GameSanctuaryService.name);

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly playerService: PlayerService,
        private readonly eventEmitter: EventEmitter2,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    async handleSanctuaryInteraction(data: InternalSanctuaryInteractionPayload): Promise<void> {
        if (!data.socketId) {
            await this.handleVirtualSanctuaryInteraction(data);
            return;
        }

        if (!this.doesSocketMatchPlayer(data.gameId, data.playerId, data.socketId)) return;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        const player = findPlayerById(data.playerId, game);
        if (!player) return;

        await this.applySanctuaryInteraction(game, player, data.direction, data.mode);
    }

    async handleVirtualSanctuaryInteraction(data: SanctuaryInteractionPayload): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const player = findPlayerById(data.playerId, game);
        if (!player || !player.isVirtual) {
            return;
        }

        await this.applySanctuaryInteraction(game, player, data.direction, data.mode);
    }

    updateEndingPlayerCombatSanctuaryBonus(player: Player): void {
        const bonus = player.state.combatSanctuaryBonus;
        const remainingTurns = bonus?.turnsRemaining ?? 0;
        const hasBonus = bonus?.isActive && remainingTurns > 0;
        if (!hasBonus) return;

        const newTurns = remainingTurns - 1;
        if (newTurns <= 0) {
            player.specs.attack -= bonus.value;
            player.specs.defense -= bonus.value;
            player.state.combatSanctuaryBonus = undefined;
            return;
        }

        player.state.combatSanctuaryBonus = { ...bonus, turnsRemaining: newTurns };
    }

    decrementSanctuaryCooldowns(game: Game): void {
        for (const row of game.gameMap.tiles) {
            for (const tile of row) {
                const mapObject = tile.object;
                if (!mapObject) continue;

                const isSanctuary = mapObject.type === MapObjectType.HealthSanctuary || mapObject.type === MapObjectType.CombatSanctuary;
                if (!isSanctuary) continue;
                if (mapObject.cooldown <= 0) continue;

                mapObject.cooldown--;
            }
        }
    }

    private emitInternalEndTurn(gameId: string, playerId: string): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(gameId, playerId) ?? '';

        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.EndTurn, {
            gameId,
            playerId,
            socketId,
        } as InternalEndTurnPayload);
    }

    private resolveActiveSanctuaryAt(game: Game, target: Coordinate): { origin: Coordinate; objectType: MapObjectType } | null {
        if (isOutOfBounds(target, game.gameMap.tiles.length, game.gameMap.tiles[0].length)) return null;

        const tile = game.gameMap.tiles[target.x][target.y];
        const sanctuaryObject = tile.object;
        if (!sanctuaryObject || !this.isActiveSanctuaryObject(sanctuaryObject.type, sanctuaryObject.cooldown)) return null;

        return { origin: sanctuaryObject.origin ?? target, objectType: sanctuaryObject.type };
    }

    private doesSocketMatchPlayer(gameId: string, playerId: string, socketId: string): boolean {
        const info = this.playerService.getPlayerAndGameFromSocketId(socketId);
        return !!info && info.gameId === gameId && info.playerId === playerId;
    }

    private async applySanctuaryInteraction(game: Game, player: Player, direction: Direction, mode: SanctuaryInteractionMode) {
        if (!this.canInteractWithSanctuary(game, player)) return;

        const target = getTargetPosition(player, direction);
        const resolved = this.resolveActiveSanctuaryAt(game, target);
        if (!resolved) return;

        player.state.remainingActions -= SANCTUARY_INTERACTION_ACTION_COST;

        const effectMultiplier = this.resolveSanctuaryEffectMultiplier(mode);

        const interactionInfo: SanctuaryInteractionInfo = { game, player, sanctuaryType: resolved.objectType as SanctuaryType };
        this.applySanctuaryEffect(interactionInfo, effectMultiplier);
        this.setSanctuaryCooldown(game, resolved.origin, SANCTUARY_COOLDOWN_TURNS);
        markSanctuaryUsed(game as FullGame, resolved.origin);

        game.players = game.players.map((currentPlayer) => (currentPlayer.id === player.id ? player : currentPlayer));
        await this.gameStoreService.updateGame(game);

        this.emitSanctuaryUsageLog({
            gameId: game.id,
            playerName: player.name,
            objectType: resolved.objectType,
            mode,
            effectMultiplier,
        });

        const newMoves = computeReachableTiles(game, player);
        if (newMoves.length === 0 && !hasUsableAction(game, player)) {
            this.emitInternalEndTurn(game.id, player.id);
        }
    }

    private isSanctuaryType(objectType: MapObjectType): boolean {
        return objectType === MapObjectType.HealthSanctuary || objectType === MapObjectType.CombatSanctuary;
    }

    private canInteractWithSanctuary(game: Game, player: Player): boolean {
        if (!player.state.position) return false;
        const isRightTurn = isPlayerInTurn(player.id, game);
        const hasEnoughActions = player.state.remainingActions >= SANCTUARY_INTERACTION_ACTION_COST;
        return isRightTurn && hasEnoughActions;
    }

    private isActiveSanctuaryObject(objectType: MapObjectType, cooldown: number): boolean {
        return this.isSanctuaryType(objectType) && cooldown <= 0;
    }

    private resolveSanctuaryEffectMultiplier(mode: SanctuaryInteractionMode): number {
        if (mode === SanctuaryInteractionMode.Normal) return 1;
        return Math.random() < DOUBLE_OR_NOTHING_SUCCESS_RATE ? 2 : 0;
    }

    private getSanctuaryLabel(objectType: MapObjectType): string {
        if (objectType === MapObjectType.HealthSanctuary) return 'sanctuaire de santé';
        return 'sanctuaire de combat';
    }

    private getSanctuaryEffectLabel(mode: SanctuaryInteractionMode, effectMultiplier: number): string {
        if (effectMultiplier <= 0) return 'sans effet';
        if (mode === SanctuaryInteractionMode.DoubleOrNothing) return `effet x${effectMultiplier}`;
        return 'effet normal';
    }

    private emitSanctuaryUsageLog(params: {
        gameId: string;
        playerName: string;
        objectType: MapObjectType;
        mode: SanctuaryInteractionMode;
        effectMultiplier: number;
    }): void {
        const sanctuaryLabel = this.getSanctuaryLabel(params.objectType);
        const effectLabel = this.getSanctuaryEffectLabel(params.mode, params.effectMultiplier);

        this.socketEmitService.emitLog(params.gameId, {
            log: {
                text: `${params.playerName} a utilisé un ${sanctuaryLabel} (${effectLabel}).`,
                playersInvolved: [params.playerName],
                time: new Date().toISOString(),
            },
        });
    }

    private applySanctuaryEffect(interactionInfo: SanctuaryInteractionInfo, effectMultiplier: number): void {
        if (effectMultiplier <= 0) return this.emitSanctuaryInteractionResultMessage(false, 0, interactionInfo);

        const player = interactionInfo.player;
        const sanctuaryType = interactionInfo.sanctuaryType;
        let hasWon = false;

        if (sanctuaryType === MapObjectType.HealthSanctuary) {
            const healedHealth = SANCTUARY_HEAL_PER_STACK * effectMultiplier;
            hasWon = healedHealth !== 0;

            const remainingHealthBeforeBonus = player.state.remainingHealth;
            player.state.remainingHealth = Math.min(player.specs.health, player.state.remainingHealth + healedHealth);
            const healedHealthPoints = player.state.remainingHealth - remainingHealthBeforeBonus;

            this.emitSanctuaryInteractionResultMessage(hasWon, healedHealthPoints, interactionInfo);
            return;
        }

        const combatBonus = player.state.combatSanctuaryBonus;
        const hasCombatBonus = combatBonus?.isActive && (combatBonus.turnsRemaining ?? 0) > 0;
        if (hasCombatBonus) return;

        const bonusValue = SANCTUARY_COMBAT_BONUS_PER_STACK * effectMultiplier;
        hasWon = bonusValue !== 0;

        player.specs.attack += bonusValue;
        player.specs.defense += bonusValue;
        player.state.combatSanctuaryBonus = {
            isActive: true,
            value: bonusValue,
            turnsRemaining: SANCTUARY_COMBAT_BONUS_TURNS,
        };
        this.emitSanctuaryInteractionResultMessage(hasWon, bonusValue, interactionInfo);
    }

    private emitSanctuaryInteractionResultMessage(hasWon: boolean, gainedValue: number, interactionInfo: SanctuaryInteractionInfo) {
        const player = interactionInfo.player;

        const playerSocketId = this.playerService.getSocketIdFromPlayerId(interactionInfo.game.id, player.id);

        let message = '';

        switch (interactionInfo.sanctuaryType) {
            case MapObjectType.HealthSanctuary:
                message = buildHealthSanctuaryInteractionMessage(hasWon, gainedValue);
                break;
            case MapObjectType.CombatSanctuary:
                message = buildCombatSanctuaryInteractionMessage(hasWon);
                break;
            default:
                return;
        }

        this.socketEmitService.emitActionResultMessage(playerSocketId, { message });
    }

    private setSanctuaryCooldown(game: Game, sanctuaryOrigin: Coordinate, cooldown: number): void {
        const sanctuaryCoordinates = getSanctuaryCoordinates(sanctuaryOrigin);

        for (const sanctuaryCoordinate of sanctuaryCoordinates) {
            const sanctuaryTile = game.gameMap.tiles[sanctuaryCoordinate.y][sanctuaryCoordinate.x];
            const sanctuaryObject = sanctuaryTile.object;
            if (!sanctuaryObject || !this.isSanctuaryType(sanctuaryObject.type)) continue;

            const currentOrigin = sanctuaryObject.origin ?? sanctuaryCoordinate;
            if (currentOrigin.x !== sanctuaryOrigin.x || currentOrigin.y !== sanctuaryOrigin.y) continue;

            sanctuaryObject.cooldown = cooldown;
        }
    }
}
