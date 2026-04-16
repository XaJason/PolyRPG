import { ICE_MALUS, POSTURE_BOOST } from '@app/constants/game-combat.constants';
import { PostureSelectionContext } from '@app/game/interfaces/posture-selection-context.interface';
import { BIG_DIE, SMALL_DIE } from '@common/common.constants';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Game } from '@common/interface/game.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';

export function rollDice(sides: number): number {
    return Math.floor(Math.random() * sides) + 1;
}

// AI use declaration
// AI broke down initial function into small bits so limit size
export function applyCombatRoundResults(attacker: Player, targetPlayer: Player, combatInfo: [PlayerCombatInfo, PlayerCombatInfo]): void {
    attacker.state.remainingHealth = Math.max(0, attacker.state.remainingHealth - combatInfo[1].damageDealt);
    targetPlayer.state.remainingHealth = Math.max(0, targetPlayer.state.remainingHealth - combatInfo[0].damageDealt);

    attacker.stats.totalHealthLost += combatInfo[1].damageDealt;
    attacker.stats.totalDamageDealt += combatInfo[0].damageDealt;
    targetPlayer.stats.totalHealthLost += combatInfo[0].damageDealt;
    targetPlayer.stats.totalDamageDealt += combatInfo[1].damageDealt;
}

export function getCombatInfo(
    attacker: Player,
    attacked: Player,
    context: PostureSelectionContext,
    game: Game,
): [PlayerCombatInfo, PlayerCombatInfo] {
    const combatInfo: [PlayerCombatInfo, PlayerCombatInfo] = [
        setupCombatInfo(game, attacker, context.attackerPosture, context.round),
        setupCombatInfo(game, attacked, context.attackedPosture, context.round),
    ];

    if (game.debugMode) {
        applyDebugModeToCombatInfo(attacker, combatInfo);
    }

    calculateCombatDamage(combatInfo);
    return combatInfo;
}

function applyDebugModeToCombatInfo(attacker: Player, combatInfo: [PlayerCombatInfo, PlayerCombatInfo]): void {
    combatInfo[0].attackDieValue = attacker.specs.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE;
    combatInfo[0].defenseDieValue = attacker.specs.style === GameStyle.Offensive ? SMALL_DIE : BIG_DIE;
    combatInfo[1].attackDieValue = 1;
    combatInfo[1].defenseDieValue = 1;
}

function calculateCombatDamage(combatInfo: [PlayerCombatInfo, PlayerCombatInfo]): void {
    combatInfo[0].damageDealt = Math.max(
        0,
        combatInfo[0].player.specs.attack +
            combatInfo[0].attackDieValue +
            combatInfo[0].attackPostureBonus -
            combatInfo[0].iceMalus -
            (combatInfo[1].player.specs.defense + combatInfo[1].defenseDieValue + combatInfo[1].defensePostureBonus - combatInfo[1].iceMalus),
    );
    combatInfo[1].damageDealt = Math.max(
        0,
        combatInfo[1].player.specs.attack +
            combatInfo[1].attackDieValue +
            combatInfo[1].attackPostureBonus -
            combatInfo[1].iceMalus -
            (combatInfo[0].player.specs.defense + combatInfo[0].defenseDieValue + combatInfo[0].defensePostureBonus - combatInfo[0].iceMalus),
    );
}
// End of AI use

// This method initializes the information that will be sent to the client to display
// the combat info
export function setupCombatInfo(game: Game, player: Player, posture: CombatPosture, round: number): PlayerCombatInfo {
    return {
        player,
        round,
        attackDieValue: rollDice(player.specs.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE),
        defenseDieValue: rollDice(player.specs.style === GameStyle.Offensive ? SMALL_DIE : BIG_DIE),
        attackPostureBonus: posture === CombatPosture.Offensive ? POSTURE_BOOST : 0,
        defensePostureBonus: posture === CombatPosture.Defensive ? POSTURE_BOOST : 0,
        iceMalus: game.gameMap.tiles[player.state.position.x][player.state.position.y].terrainType === MapTerrainType.Ice ? ICE_MALUS : 0,
        damageDealt: 0,
    };
}
