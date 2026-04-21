export function getRatioError(ratio: number): string {
    return 'The terrain tile to total play area ratio should be greater than ' + ratio;
}

export function getStartPointsCountError(count: number): string {
    return 'All ' + count + ' start points should be placed.';
}

export function getGameMapSizeError(expectedSize: number): string {
    return 'The map size should be ' + expectedSize + 'x' + expectedSize + '.';
}

export function getMaxSanctuaryCountError(maxCount: number): string {
    return 'The sanctuary count should not exceed ' + maxCount + '.';
}
