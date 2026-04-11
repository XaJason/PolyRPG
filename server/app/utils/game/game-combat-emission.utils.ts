import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { buildDetailedCombatLogs } from '@app/utils/game/game-combat-logs.utils';
import { resolveCombatSocketIds } from '@app/utils/game/game-combat-socket.utils';
import { Game } from '@common/interface/game.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';

interface CombatResultLogContext {
    socketEmitService: SocketEmitService;
    gameId: string;
    attackerName: string;
    defenderName: string;
    resultText: string;
}

interface PrivateCombatRoundLogContext {
    socketEmitService: SocketEmitService;
    playerService: PlayerService;
    gameId: string;
    attacker: Player;
    targetPlayer: Player;
    combatInfo: [PlayerCombatInfo, PlayerCombatInfo];
}

interface PrivateLogContext {
    socketEmitService: SocketEmitService;
    gameId: string;
    playersInvolved: string[];
    detailedLogs: string[];
    privateSocketIds: string[];
}

export function emitCombatStartLog(socketEmitService: SocketEmitService, gameId: string, attacker: Player, targetPlayer: Player): void {
    socketEmitService.emitLog(gameId, {
        log: {
            text: `Début du combat entre ${attacker.name} et ${targetPlayer.name}.`,
            playersInvolved: [attacker.name, targetPlayer.name],
            time: new Date().toISOString(),
        },
    });
}

export function emitCombatResultLogs(context: CombatResultLogContext): void {
    const playersInvolved = context.defenderName ? [context.attackerName, context.defenderName] : [context.attackerName];
    const time = new Date().toISOString();
    context.socketEmitService.emitLog(context.gameId, {
        log: {
            text: 'Fin du combat.',
            playersInvolved,
            time,
        },
    });
    context.socketEmitService.emitLog(context.gameId, {
        log: {
            text: `Résultat du combat: ${context.resultText}`,
            playersInvolved,
            time,
        },
    });
}

export function emitGameOverLog(socketEmitService: SocketEmitService, game: Game, winner: Player): void {
    const activePlayerNames = game.players.filter((currentPlayer) => !currentPlayer.state.hasLeftGame).map((currentPlayer) => currentPlayer.name);
    const text = `Fin de partie! Vainqueur: ${winner.name}. Joueurs actifs: ${activePlayerNames.join(', ')}`;
    socketEmitService.emitLog(game.id, {
        log: {
            text,
            playersInvolved: activePlayerNames,
            time: new Date().toISOString(),
        },
    });
}

export function emitPrivateCombatRoundLogs(context: PrivateCombatRoundLogContext): void {
    const attackerInfo = context.combatInfo[0];
    const defenderInfo = context.combatInfo[1];
    const detailedLogs = buildDetailedCombatLogs(context.attacker, context.targetPlayer, attackerInfo, defenderInfo);
    const privateSocketIds = resolveCombatSocketIds(context.playerService, context.gameId, context.attacker.id, context.targetPlayer.id);
    emitPrivateLogs({
        socketEmitService: context.socketEmitService,
        gameId: context.gameId,
        playersInvolved: [context.attacker.name, context.targetPlayer.name],
        detailedLogs,
        privateSocketIds,
    });
}

function emitPrivateLogs(context: PrivateLogContext): void {
    if (!context.privateSocketIds.length) {
        return;
    }

    for (const detailedLog of context.detailedLogs) {
        context.socketEmitService.emitLog(
            context.gameId,
            {
                log: {
                    text: detailedLog,
                    playersInvolved: context.playersInvolved,
                    time: new Date().toISOString(),
                },
            },
            context.privateSocketIds,
        );
    }
}
