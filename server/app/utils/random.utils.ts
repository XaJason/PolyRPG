export function pickRandomValue<T>(values: readonly T[]): T {
    const randomIndex = Math.floor(Math.random() * values.length);
    return values[randomIndex];
}

export function getRandomIntegerInclusive(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive < minInclusive) {
        throw new Error('The maximum bound must be greater than or equal to the minimum bound.');
    }

    const rangeSize = maxInclusive - minInclusive + 1;
    return Math.floor(Math.random() * rangeSize) + minInclusive;
}
