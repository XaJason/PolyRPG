import { ErrorSchema } from '@app/model/schema/error.schema';
import { ErrorType } from '@common/enum/error-type.enum';
import { BadRequestException, HttpStatus } from '@nestjs/common';

export function getErrorObject(error: unknown): ErrorSchema {
    const errorObject: ErrorSchema = {
        type: ErrorType.INTERNAL,
    };

    if (error instanceof BadRequestException) {
        errorObject.type = ErrorType.VALIDATION;
        const badRequest = error as BadRequestException;
        const response = badRequest.getResponse() as { message: string[] };
        errorObject.messages = response.message;
    } else if (error instanceof Error) errorObject.message = error.message;
    else if (typeof error === 'string') errorObject.message = error;

    return errorObject;
}

export function getErrorResponseCode(errorType: ErrorType): number {
    switch (errorType) {
        case ErrorType.NOT_FOUND:
            return HttpStatus.NOT_FOUND;
        case ErrorType.VALIDATION:
            return HttpStatus.BAD_REQUEST;
        case ErrorType.CONFLICT:
            return HttpStatus.CONFLICT;
        default:
            return HttpStatus.INTERNAL_SERVER_ERROR;
    }
}
