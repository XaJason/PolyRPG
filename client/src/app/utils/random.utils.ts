export function pickRandomValue<T>(values: readonly T[]): T {
    const randomIndex = Math.floor(Math.random() * values.length);
    return values[randomIndex];
}
