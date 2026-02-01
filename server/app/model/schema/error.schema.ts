import { ErrorType } from '@common/enum/error-type.enum';

export class ErrorSchema {
    type: ErrorType;
    message?: string;
    messages?: string[];
}
