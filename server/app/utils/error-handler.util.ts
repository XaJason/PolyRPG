import { HttpStatus } from '@nestjs/common';

export function getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    return String(error);
}

export function getErrorResponseCode(errorMessage: string): number {
    if (errorMessage.includes('not find')) return HttpStatus.NOT_FOUND;

    if (errorMessage.includes('invalid')) return HttpStatus.BAD_REQUEST;

    if (errorMessage.includes('unauthorized')) return HttpStatus.UNAUTHORIZED;

    if (errorMessage.includes('forbidden')) return HttpStatus.FORBIDDEN;

    if (errorMessage.includes('already exists')) return HttpStatus.CONFLICT;

    if (errorMessage.includes('does not have')) return HttpStatus.NO_CONTENT;

    return HttpStatus.INTERNAL_SERVER_ERROR;
}
