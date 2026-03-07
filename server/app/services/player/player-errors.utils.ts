import { ErrorSchema } from '@app/model/schema/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';

export const PLAYER_NAME_TAKEN_MESSAGE = 'Le nom de joueur est déjà pris dans ce jeu';
export const PLAYER_AVATAR_TAKEN_MESSAGE = "L'avatar est déjà pris dans ce jeu";
export const PLAYER_ID_DUPLICATE_MESSAGE = 'Un joueur avec le même ID existe déjà dans ce jeu';
export const UNAUTHORIZED_REQUEST_MESSAGE = 'Requête non autorisée';
export const ONLY_HOST_CAN_KICK_MESSAGE = "Seul l'hôte peut expulser des joueurs";
export const KICKED_PLAYER_NOT_FOUND_MESSAGE = "Le joueur à expulser n'existe pas dans ce jeu";
export const HOST_CANNOT_KICK_SELF_MESSAGE = "L'hôte ne peut pas s'expulser lui-même";
export const SOCKET_NOT_FOUND_FOR_KICKED_PLAYER_MESSAGE = 'Impossible de trouver le socket du joueur à expulser';
export const PLAYER_KICKED_MESSAGE = "Vous avez été expulsé du jeu par l'hôte";

export function createPlayerError(type: ErrorType, message: string): ErrorSchema {
    return { type, message };
}

export function rejectPlayerError(type: ErrorType, message: string): Promise<never> {
    return Promise.reject(createPlayerError(type, message));
}

export function createPlayerValidationError(messages: string[]): ErrorSchema {
    return { type: ErrorType.Validation, messages };
}
