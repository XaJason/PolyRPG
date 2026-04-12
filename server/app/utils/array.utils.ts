import { RANDOMIZING_FACTOR } from '@common/common.constants';

export function shuffleArray<T>(values: T[]): T[] {
    return [...values].sort(() => Math.random() - RANDOMIZING_FACTOR);
}
