/**
 * TEST STRATEGY
 * Stateless logic verification
 *
 * EDGE CASES
 * - Passing unknown error types to getErrorObject
 * - Passing unknown error types to getErrorResponseCode
 */

import { ErrorType } from '@common/enum/error-type.enum';
import { getErrorObject, getErrorResponseCode } from './error-handler.util';
import { BadRequestException, HttpStatus } from '@nestjs/common';

describe('ErrorHandler', () => {
    describe('getErrorObject', () => {
        it('should return INTERNAL error with a message for an Error', () => {
            const message = 'An error occurred';
            const error = new Error(message);
            const result = getErrorObject(error);
            expect(result).toEqual({
                type: ErrorType.INTERNAL,
                message,
            });
        });

        it('should return INTERNAL error with a message for string error', () => {
            const message = 'A string error';
            const result = getErrorObject(message);
            expect(result).toEqual({
                type: ErrorType.INTERNAL,
                message,
            });
        });

        it('should return VALIDATION error with messages for BadRequestException', () => {
            const messages = ['Invalid input'];
            const badRequest = new BadRequestException(messages);
            const result = getErrorObject(badRequest);
            expect(result).toEqual({
                type: ErrorType.VALIDATION,
                messages,
            });
        });

        it('should return INTERNAL error with no message for unknown error type', () => {
            const unknownError = { someField: 'someValue' };
            const result = getErrorObject(unknownError);
            expect(result).toEqual({
                type: ErrorType.INTERNAL,
            });
        });
    });

    describe('getErrorResponseCode', () => {
        it.each([
            { type: ErrorType.NOT_FOUND, expectedStatus: HttpStatus.NOT_FOUND },
            { type: ErrorType.CONFLICT, expectedStatus: HttpStatus.CONFLICT },
            { type: ErrorType.VALIDATION, expectedStatus: HttpStatus.BAD_REQUEST },
            { type: ErrorType.INTERNAL, expectedStatus: HttpStatus.INTERNAL_SERVER_ERROR },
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
