/**
 * TEST STRATEGY
 * Verifies that error-handler utilities correctly classify thrown values and
 * map error types to HTTP status codes. Both functions are pure with no
 * dependencies and are tested directly without any mocking.
 *
 * EDGE CASES:
 * - getErrorObject with an unrecognized object shape: must return an Internal
 *   error with no message field rather than crashing or leaking the raw value.
 * - getErrorResponseCode with an unknown ErrorType string: must fall back to
 *   INTERNAL_SERVER_ERROR rather than returning undefined or throwing.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 */

import { INTERNAL_ERROR_MESSAGE } from '@app/constants/error.constants';
import { getErrorObject, getErrorResponseCode } from '@app/utils/error-handler.utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { BadRequestException, HttpStatus } from '@nestjs/common';

describe('ErrorHandler', () => {
    describe('getErrorObject', () => {
        it('should return Internal error with a message for an Error', () => {
            const message = 'An error occurred';
            const error = new Error(message);
            const result = getErrorObject(error);
            expect(result).toEqual({
                type: ErrorType.Internal,
                message,
            });
        });

        it('should return Internal error with a message for string error', () => {
            const message = 'A string error';
            const result = getErrorObject(message);
            expect(result).toEqual({
                type: ErrorType.Internal,
                message,
            });
        });

        it('should return Validation error with messages for BadRequestException', () => {
            const messages = ['Invalid input'];
            const badRequest = new BadRequestException(messages);
            const result = getErrorObject(badRequest);
            expect(result).toEqual({
                type: ErrorType.Validation,
                messages,
            });
        });

        it('should return Internal error with no message for unknown error type', () => {
            const unknownError = { someField: 'someValue' };
            const result = getErrorObject(unknownError);
            expect(result).toEqual({
                type: ErrorType.Internal,
                message: INTERNAL_ERROR_MESSAGE,
            });
        });
    });

    describe('getErrorResponseCode', () => {
        it.each([
            { type: ErrorType.NotFound, expectedStatus: HttpStatus.NOT_FOUND },
            { type: ErrorType.Conflict, expectedStatus: HttpStatus.CONFLICT },
            { type: ErrorType.Validation, expectedStatus: HttpStatus.BAD_REQUEST },
            { type: ErrorType.Internal, expectedStatus: HttpStatus.INTERNAL_SERVER_ERROR },
        ])('should map error type %s to status code %d', ({ type, expectedStatus }) => {
            const testError = {
                type,
                message: 'Test error message',
            };

            const statusCode = getErrorResponseCode(testError.type);
            expect(statusCode).toBe(expectedStatus);
        });

        it('should return INTERNAL_SERVER_ERROR for unknown error type', () => {
            const type = 'UNKNOWN_TYPE' as ErrorType;

            const statusCode = getErrorResponseCode(type);
            expect(statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
        });
    });
});
