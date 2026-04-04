import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';

interface CombatTotals {
    attackerAttackTotal: number;
    defenderDefenseTotal: number;
    defenderAttackTotal: number;
    attackerDefenseTotal: number;
}

export function buildDetailedCombatLogs(
    attacker: Player,
    targetPlayer: Player,
    attackerInfo: PlayerCombatInfo,
    defenderInfo: PlayerCombatInfo,
): string[] {
    const totals = buildCombatTotals(attackerInfo, defenderInfo);

    const attackA = formatAttackLog(attacker.name, attackerInfo, totals.attackerAttackTotal);
    const defenseB = formatDefenseLog(targetPlayer.name, defenderInfo, totals.defenderDefenseTotal);
    const attackB = formatAttackLog(targetPlayer.name, defenderInfo, totals.defenderAttackTotal);
    const defenseA = formatDefenseLog(attacker.name, attackerInfo, totals.attackerDefenseTotal);
    const diffAB = formatDifferenceLog(attacker.name, totals.attackerAttackTotal, targetPlayer.name, totals.defenderDefenseTotal);
    const diffBA = formatDifferenceLog(targetPlayer.name, totals.defenderAttackTotal, attacker.name, totals.attackerDefenseTotal);
    const resultAB = formatResultLog(attacker.name, targetPlayer.name, attackerInfo.damageDealt);
    const resultBA = formatResultLog(targetPlayer.name, attacker.name, defenderInfo.damageDealt);

    return [attackA, defenseB, attackB, defenseA, diffAB, diffBA, resultAB, resultBA];
}

function buildCombatTotals(attackerInfo: PlayerCombatInfo, defenderInfo: PlayerCombatInfo): CombatTotals {
    return {
        attackerAttackTotal: attackerInfo.player.specs.attack + attackerInfo.attackDieValue + attackerInfo.attackPostureBonus - attackerInfo.iceMalus,
        defenderDefenseTotal:
            defenderInfo.player.specs.defense + defenderInfo.defenseDieValue + defenderInfo.defensePostureBonus - defenderInfo.iceMalus,
        defenderAttackTotal: defenderInfo.player.specs.attack + defenderInfo.attackDieValue + defenderInfo.attackPostureBonus - defenderInfo.iceMalus,
        attackerDefenseTotal:
            attackerInfo.player.specs.defense + attackerInfo.defenseDieValue + attackerInfo.defensePostureBonus - attackerInfo.iceMalus,
    };
}

function formatAttackLog(playerName: string, info: PlayerCombatInfo, total: number): string {
    return [
        `Calcul détaillé pour attaque (${playerName}) :`,
        `valeur de base ${info.player.specs.attack},`,
        `bonus de posture ${info.attackPostureBonus},`,
        `résultat de dé ${info.attackDieValue},`,
        `malus ${info.iceMalus}, total ${total}.`,
    ].join(' ');
}

function formatDefenseLog(playerName: string, info: PlayerCombatInfo, total: number): string {
    return [
        `Calcul détaillé pour défense (${playerName}) :`,
        `valeur de base ${info.player.specs.defense},`,
        `bonus de posture ${info.defensePostureBonus},`,
        `résultat de dé ${info.defenseDieValue},`,
        `malus ${info.iceMalus}, total ${total}.`,
    ].join(' ');
}

function formatDifferenceLog(attackerName: string, attackTotal: number, defenderName: string, defenseTotal: number): string {
    return `Différence ${attackerName} attaque (${attackTotal}) - ${defenderName} défense (${defenseTotal}) = ${attackTotal - defenseTotal}.`;
}

function formatResultLog(attackerName: string, defenderName: string, damage: number): string {
    const resultText = damage > 0 ? `${damage} dégât(s)` : 'aucun dégât';
    return `Résultat de l'attaque de ${attackerName} sur ${defenderName} : ${resultText}.`;
}
