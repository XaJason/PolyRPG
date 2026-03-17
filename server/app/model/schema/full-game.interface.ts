import { Game } from '@common/interface/game.interface';

export interface FullGame extends Game {
    previewImage: string;
    selectedAvatars: Set<number>;
}
