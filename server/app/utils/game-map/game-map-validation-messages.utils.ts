export function getRatioError(ratio: number): string {
    return 'Le ratio tuiles de terrain/surface totale de la zone de jeu devrait être supérieur à ' + ratio;
}

export function getStartPointsCountError(count: number): string {
    return 'Les ' + count + ' points de départ devraient être placés.';
}

export function getGameMapSizeError(expectedSize: number): string {
    return 'La taille de la carte devrait etre de ' + expectedSize + 'x' + expectedSize + '.';
}

export function getMaxSanctuaryCountError(maxCount: number): string {
    return 'Le nombre de sanctuaires ne devrait pas dépasser ' + maxCount + '.';
}
