import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export function findPlayerById(playerId: string, game: Game): Player | null {
    return game.players.find((player) => player.id === playerId) ?? null;
}
