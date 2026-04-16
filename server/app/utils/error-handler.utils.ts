import { INTERNAL_ERROR_MESSAGE } from '@app/constants/error.constants';
import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { BadRequestException, HttpStatus } from '@nestjs/common';

export function getErrorObject(error: unknown): ErrorSchema {
    const errorObject: ErrorSchema = {
        type: ErrorType.Internal,
    };

    if (error instanceof BadRequestException) {
        errorObject.type = ErrorType.Validation;
        const response = error.getResponse() as { message: string[] };
        errorObject.messages = response.message;
    } else if (error instanceof Error) errorObject.message = error.message;
    else if (typeof error === 'string') errorObject.message = error;

    if (!errorObject.message && !errorObject.messages) errorObject.message = INTERNAL_ERROR_MESSAGE;

    return errorObject;
}

export function getErrorResponseCode(errorType: ErrorType): number {
    switch (errorType) {
        case ErrorType.NotFound:
            return HttpStatus.NOT_FOUND;
        case ErrorType.Validation:
            return HttpStatus.BAD_REQUEST;
        case ErrorType.Conflict:
            return HttpStatus.CONFLICT;
        case ErrorType.Forbidden:
            return HttpStatus.FORBIDDEN;
        default:
            return HttpStatus.INTERNAL_SERVER_ERROR;
    }
}
