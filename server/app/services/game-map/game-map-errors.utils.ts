import { ErrorSchema } from '@app/model/schema/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { isMongoId } from 'class-validator';

export const BAD_MAP_ID_FORMAT_MESSAGE = "Le format de l'identifiant de la carte de jeu est invalide.";
export const GAME_MAP_NOT_FOUND_MESSAGE = 'Impossible de trouver la carte de jeu';
export const DUPLICATE_GAME_MAP_NAME_MESSAGE = 'Une carte de jeu avec le même nom existe déjà.';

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
