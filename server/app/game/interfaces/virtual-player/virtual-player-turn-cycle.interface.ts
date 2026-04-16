import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualObjective } from './virtual-player-objective.interface';

export interface ReverseMoveProgressContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    currentPosition: Coordinate;
    nextPosition: Coordinate;
}
