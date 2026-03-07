export const errorDescriptionInvalid = 'La description du jeu doit contenir au moins un caractère non nul.';
export const errorMapNotConnected = 'Toutes les tuiles de terrain devraient être connectées entre elles.';
export const errorInvalidStartPointPlacement = 'Chaque point de départ devrait être placé sur une tuile de terrain.';

export function getRatioError(ratio: number): string {
    return 'Le ratio tuiles de terrain/surface totale de la zone de jeu devrait être supérieur à ' + ratio;
}

export function getStartPointsCountError(count: number): string {
    return 'Les ' + count + ' points de départ devraient être placés.';
}

export function getGameMapSizeError(expectedSize: number): string {
    return 'La taille de la carte devrait etre de ' + expectedSize + 'x' + expectedSize + '.';
}
