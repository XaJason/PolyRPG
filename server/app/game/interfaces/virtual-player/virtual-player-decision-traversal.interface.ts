import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualObjective } from './virtual-player-objective.interface';

export interface TraversalContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    defensiveProfile: boolean;
}
