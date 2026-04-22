import { existsSync } from 'fs';
import { join, resolve } from 'path';

const GAME_ASSETS_ROOT_CANDIDATES = ['packages/game-assets/assets', '../packages/game-assets/assets'];

const resolveGameAssetsRoot = (): string => {
    for (const candidate of GAME_ASSETS_ROOT_CANDIDATES) {
        const candidatePath = resolve(process.cwd(), candidate);
        if (existsSync(candidatePath)) {
            return candidatePath;
        }
    }

    return resolve(process.cwd(), GAME_ASSETS_ROOT_CANDIDATES[0]);
};

export const GAME_ASSETS_ROOT = resolveGameAssetsRoot();

export const resolveGameAssetAbsolutePath = (assetRelativePath: string): string => {
    return join(GAME_ASSETS_ROOT, assetRelativePath);
};
