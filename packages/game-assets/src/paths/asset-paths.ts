export const GAME_ASSETS_TILES_DIR = 'tiles';

export const toAssetRelativePath = (fileName: string): string => `${GAME_ASSETS_TILES_DIR}/${fileName}`;

export const toClientAssetUrl = (assetRelativePath: string): string => `assets/${assetRelativePath}`;
