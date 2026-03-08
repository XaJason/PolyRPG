import { HTTP_SERVER_ERROR_STATUS_MIN, INTERNAL_ERROR_MESSAGE } from '@app/constants/error.constants';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { getErrorObject, getErrorResponseCode } from '@app/utils/error-handler.utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { CallHandler, ExecutionContext, HttpException, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
export { INTERNAL_ERROR_MESSAGE };

@Injectable()
export class ErrorInterceptor implements NestInterceptor {
    private readonly logger = new Logger(ErrorInterceptor.name);

    /* eslint-disable @typescript-eslint/no-explicit-any -- it's necessary since it's how nestjs defines the return type of the intercept */
    public intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        return next.handle().pipe(
            catchError((error) => {
                const request = context.switchToHttp().getRequest();
                const { method, url } = request;
                const errorObject = error.type ? (error as ErrorSchema) : getErrorObject(error);
                const statusCode = getErrorResponseCode(errorObject.type);

                if (statusCode >= HTTP_SERVER_ERROR_STATUS_MIN) {
                    this.logger.error(
                        `${method} ${url} - Status: ${statusCode} - Error: ${errorObject.message || errorObject.messages}`,
                        error.stack,
                    );
                }

                if (errorObject.type === ErrorType.Internal) {
                    errorObject.message = INTERNAL_ERROR_MESSAGE;
                }

                return throwError(() => new HttpException(errorObject, statusCode));
            }),
        );
    }
}
