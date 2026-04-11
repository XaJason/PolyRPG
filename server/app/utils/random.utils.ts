export function pickRandomValue<T>(values: readonly T[]): T {
    const randomIndex = Math.floor(Math.random() * values.length);
    return values[randomIndex];
}

export function getRandomIntegerInclusive(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive < minInclusive) {
        throw new Error('La borne maximale doit etre superieure ou egale a la borne minimale.');
    }

    const rangeSize = maxInclusive - minInclusive + 1;
    return Math.floor(Math.random() * rangeSize) + minInclusive;
}
