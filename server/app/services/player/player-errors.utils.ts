import { ErrorSchema } from '@app/model/schema/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';

export function createPlayerError(type: ErrorType, message: string): ErrorSchema {
    return { type, message };
}

export function rejectPlayerError(type: ErrorType, message: string): Promise<never> {
    return Promise.reject(createPlayerError(type, message));
}

export function createPlayerValidationError(messages: string[]): ErrorSchema {
    return { type: ErrorType.Validation, messages };
}
