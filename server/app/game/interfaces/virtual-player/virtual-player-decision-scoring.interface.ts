import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualObjective } from './virtual-player-objective.interface';

export interface MovementScoreContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    nearestEnemy: Player | null;
    defensiveProfile: boolean;
}
