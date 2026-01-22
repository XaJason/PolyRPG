export enum MapSize {
    Size10x10 = '10x10',
    Size15x15 = '15x15',
    Size20x20 = '20x20',
}

export const MAP_SIZE_REQUIREMENTS = {
    [MapSize.Size10x10]: 2,
    [MapSize.Size15x15]: 4,
    [MapSize.Size20x20]: 6,
};
