import { Player } from '@common/interface/player.interface';
import { Game } from '@common/interface/game.interface';

export function findPlayerById(playerId: string, game: Game): Player | null {
    return game.players.find((p) => p.id === playerId) || null;
}
