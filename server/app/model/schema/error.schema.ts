import { ErrorType } from '@common/enum/error-type.enum';

export interface ErrorSchema {
    type: ErrorType;
    message?: string;
    messages?: string[];
}
