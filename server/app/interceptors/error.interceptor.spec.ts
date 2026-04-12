/**
 * TEST STRATEGY
 * Verifies that ErrorInterceptor correctly catches stream errors, maps them
 * to HttpExceptions with the appropriate status code, and controls logging.
 * ErrorHandler utilities are spied on to isolate the interceptor's own branching
 * logic from the mapping logic tested elsewhere.
 *
 * EDGE CASES:
 * - Internal error message masking: when error type is Internal, the original
 *   message must be replaced with the generic INTERNAL_ERROR_MESSAGE constant
 *   to avoid leaking implementation details to the client.
 * - Plain Error (non-ErrorSchema) input: triggers a distinct code path where
 *   getErrorObject converts it to an ErrorSchema - and unlike ErrorSchema errors,
 *   this case must always produce a logger call.
 * AI USAGE DECLARATION:
 * - Header comments
 */
import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { ErrorInterceptor, INTERNAL_ERROR_MESSAGE } from '@app/interceptors/error.interceptor';
import * as errorHandler from '@app/utils/error-handler.utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { CallHandler, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { throwError } from 'rxjs';

describe('ErrorInterceptor', () => {
    let interceptor: ErrorInterceptor;
    let mockContext: jest.Mocked<ExecutionContext>;
    let mockCallHandler: jest.Mocked<CallHandler>;
    let loggerErrorSpy: jest.SpyInstance;

    beforeEach(async () => {
        const module = await Test.createTestingModule({
            providers: [ErrorInterceptor],
        }).compile();

        interceptor = module.get<ErrorInterceptor>(ErrorInterceptor);
        loggerErrorSpy = jest.spyOn(interceptor['logger'], 'error').mockImplementation();

        jest.spyOn(errorHandler, 'getErrorObject').mockReturnValue({
            type: ErrorType.Internal,
        });
        jest.spyOn(errorHandler, 'getErrorResponseCode').mockReturnValue(HttpStatus.INTERNAL_SERVER_ERROR);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    function setupMocks(error: ErrorSchema | Error, statusCode: number) {
        mockCallHandler = { handle: jest.fn().mockReturnValue(throwError(() => error)) };
        mockContext = {
            switchToHttp: jest.fn().mockReturnValue({
                getRequest: jest.fn().mockReturnValue({ method: 'GET', url: '/test' }),
            }),
        } as unknown as jest.Mocked<ExecutionContext>;
        jest.spyOn(errorHandler, 'getErrorResponseCode').mockReturnValue(statusCode);
    }

    function expectedErrorResponse(done: jest.DoneCallback, errorObject: ErrorSchema, statusCode: number, shouldLog: boolean) {
        return {
            error: (err: HttpException) => {
                expect(err.getStatus()).toBe(statusCode);
                expect(err.getResponse()).toEqual(errorObject);
                if (shouldLog) {
                    expect(loggerErrorSpy).toHaveBeenCalled();
                } else {
                    expect(loggerErrorSpy).not.toHaveBeenCalled();
                }
                done();
            },
        };
    }

    it('should handle error with ErrorSchema type', (done) => {
        const testError = {
            type: ErrorType.Conflict,
            message: 'sample conflict error',
            messages: ['Conflict occurred'],
        };

        setupMocks(testError, HttpStatus.CONFLICT);

        interceptor.intercept(mockContext, mockCallHandler).subscribe(expectedErrorResponse(done, testError, HttpStatus.CONFLICT, false));
    });

    it('should convert unknown error to ErrorSchema', (done) => {
        const testError = new Error('Unknown error');
        const errorSchema = {
            type: ErrorType.Internal,
            message: 'Unknown error',
        };

        setupMocks(testError, HttpStatus.INTERNAL_SERVER_ERROR);
        jest.spyOn(errorHandler, 'getErrorObject').mockReturnValue(errorSchema);

        interceptor
            .intercept(mockContext, mockCallHandler)
            .subscribe(expectedErrorResponse(done, errorSchema, HttpStatus.INTERNAL_SERVER_ERROR, true));
    });

    it('should mask internal error message', (done) => {
        const testError = {
            type: ErrorType.Internal,
            message: 'Some internal error message',
        };

        setupMocks(testError, HttpStatus.INTERNAL_SERVER_ERROR);

        interceptor.intercept(mockContext, mockCallHandler).subscribe(
            expectedErrorResponse(
                done,
                {
                    type: ErrorType.Internal,
                    message: INTERNAL_ERROR_MESSAGE,
                },
                HttpStatus.INTERNAL_SERVER_ERROR,
                true,
            ),
        );
    });
});
