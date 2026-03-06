import { CallHandler, ExecutionContext, HttpStatus, Injectable, NestInterceptor } from '@nestjs/common';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class NoContentInterceptor implements NestInterceptor {
    /* eslint-disable @typescript-eslint/no-explicit-any -- it's necessary since it's how nestjs defines the return type of the intercept */
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
        return next.handle().pipe(
            map((data) => {
                const response = context.switchToHttp().getResponse<Response>();
                const nullishSentinel = Symbol('nullish');
                const isNullish = (data ?? nullishSentinel) === nullishSentinel;

                const isEmpty = isNullish || (Array.isArray(data) && data.length === 0);

                if (!isEmpty) return data;

                response.status(HttpStatus.NO_CONTENT);
                return data;
            }),
        );
    }
}
