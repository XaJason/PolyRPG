import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export interface GameActionData {
    self: Player | null;
    game: Game | null;
    adjacentPlayersByCoordinate: Map<string, Player>;
}
