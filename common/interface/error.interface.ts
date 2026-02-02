import { ErrorType } from "@common/enum/error-type.enum";

export interface ErrorResponse {
    statusCode: number;
    type: ErrorType;
    message?: string;
    messages?: string[];
}
