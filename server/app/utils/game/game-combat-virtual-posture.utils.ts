import { PostureSelectionContext } from '@app/game/interfaces/posture-selection-context.interface';
import { findPlayerById } from '@app/utils/game/game-player-query.utils';
import { isAggressiveVirtualPlayer } from '@app/utils/game/virtual-player/virtual-player-type.utils';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { Game } from '@common/interface/game.interface';

export function applyVirtualPostures(game: Game, context: PostureSelectionContext): void {
    const attacker = findPlayerById(context.playersInCombat[0], game);
    const attacked = findPlayerById(context.playersInCombat[1], game);

    if (attacker?.isVirtual && context.attackerPosture == null) {
        context.attackerPosture = isAggressiveVirtualPlayer(attacker) ? CombatPosture.Offensive : CombatPosture.Defensive;
    }

    if (attacked?.isVirtual && context.attackedPosture == null) {
        context.attackedPosture = isAggressiveVirtualPlayer(attacked) ? CombatPosture.Offensive : CombatPosture.Defensive;
    }
}
