import { Player } from '@common/interface/player.interface';

export interface CreateGameResponse {
    gameId: string;
    player: Player;
}
