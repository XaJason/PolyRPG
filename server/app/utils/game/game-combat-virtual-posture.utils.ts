import { PostureSelectionContext } from '@app/game/interfaces/posture-selection-context.interface';
import { findPlayerById } from '@app/utils/game/game-player-query.utils';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { Game } from '@common/interface/game.interface';

export function applyVirtualPostures(game: Game, context: PostureSelectionContext): void {
    const attacker = findPlayerById(context.playersInCombat[0], game);
    const attacked = findPlayerById(context.playersInCombat[1], game);

    if (attacker?.isVirtual && context.attackerPosture == null) {
        context.attackerPosture = attacker.specs.style === GameStyle.Offensive ? CombatPosture.Offensive : CombatPosture.Defensive;
    }

    if (attacked?.isVirtual && context.attackedPosture == null) {
        context.attackedPosture = attacked.specs.style === GameStyle.Offensive ? CombatPosture.Offensive : CombatPosture.Defensive;
    }
}
