import { Logger } from '@nestjs/common';
import { existsSync } from 'fs';
import { join, resolve } from 'path';

// Candidates relative to process.cwd()
const CWD_CANDIDATES = ['packages/game-assets/assets', '../packages/game-assets/assets'];

// Candidates relative to __dirname (this file's compiled location).
// In ts-node (dev):      server/app/utils/game-assets/  → 4 levels up
// In compiled JS (prod):  out/server/app/utils/game-assets/ → 5 levels up
const DIRNAME_CANDIDATES = [
    join(__dirname, '..', '..', '..', '..', 'packages', 'game-assets', 'assets'),
    join(__dirname, '..', '..', '..', '..', '..', 'packages', 'game-assets', 'assets'),
    join(__dirname, '..', '..', '..', '..', '..', '..', 'packages', 'game-assets', 'assets'),
];

const resolveGameAssetsRoot = (): string => {
    const logger = new Logger('GameAssetsPathResolver');

    for (const candidate of CWD_CANDIDATES) {
        const candidatePath = resolve(process.cwd(), candidate);
        if (existsSync(candidatePath)) {
            logger.log(`Game assets root resolved via cwd: ${candidatePath}`);
            return candidatePath;
        }
    }

    for (const candidatePath of DIRNAME_CANDIDATES) {
        const resolved = resolve(candidatePath);
        if (existsSync(resolved)) {
            logger.log(`Game assets root resolved via __dirname: ${resolved}`);
            return resolved;
        }
    }

    const fallback = resolve(process.cwd(), CWD_CANDIDATES[0]);
    logger.error(
        `Game assets root NOT FOUND. Preview generation will fail. ` +
            `Tried cwd-based: [${CWD_CANDIDATES.map((c) => resolve(process.cwd(), c)).join(', ')}] ` +
            `and __dirname-based: [${DIRNAME_CANDIDATES.map((c) => resolve(c)).join(', ')}]. ` +
            `Falling back to: ${fallback}`,
    );
    return fallback;
};

export const GAME_ASSETS_ROOT = resolveGameAssetsRoot();

export const resolveGameAssetAbsolutePath = (assetRelativePath: string): string => {
    return join(GAME_ASSETS_ROOT, assetRelativePath);
};
