import { CallHandler, ExecutionContext, HttpStatus, Injectable, NestInterceptor } from '@nestjs/common';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class NoContentInterceptor implements NestInterceptor {
    /* eslint-disable @typescript-eslint/no-explicit-any -- it's necessary since it's how nestjs defines the return type of the intercept */
    public intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        return next.handle().pipe(
            map((data) => {
                const response = context.switchToHttp().getResponse<Response>();
                const isEmptyArray = Array.isArray(data) && data.length === 0;
                const isEmpty = data === null || typeof data === 'undefined' || isEmptyArray;

                if (!isEmpty) return data;

                response.status(HttpStatus.NO_CONTENT);
                return data;
            }),
        );
    }
}
