import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export interface CombatVictoryHook {
    checkAndHandleVictory(player: Player, game: Game): boolean;
}

export interface CombatFlagDropHook {
    dropFlagIfNeeded(player: Player, game: Game, dropOrigin?: Player['state']['position']): void;
}

export interface CombatOutcomeHooks extends CombatVictoryHook, CombatFlagDropHook {}
