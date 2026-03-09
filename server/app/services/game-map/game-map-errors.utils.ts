import { ErrorSchema } from '@app/model/schema/error.interface';
import { BAD_MAP_ID_FORMAT_MESSAGE } from '@app/services/game-map/game-map-errors.constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { isMongoId } from 'class-validator';

export function getInvalidMapSizeMessage(mapSize: string): string {
    return `La taille de la carte de jeu "${mapSize}" est invalide.`;
}

export function createGameMapError(type: ErrorType, message: string): ErrorSchema {
    return { type, message };
}

export function rejectGameMapError(type: ErrorType, message: string): Promise<never> {
    return Promise.reject(createGameMapError(type, message));
}

export function validateMongoIdOrReject(id: string): Promise<void> {
    if (isMongoId(id)) return Promise.resolve();
    return rejectGameMapError(ErrorType.Validation, BAD_MAP_ID_FORMAT_MESSAGE);
}
