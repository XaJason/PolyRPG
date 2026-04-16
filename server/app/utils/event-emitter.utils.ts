// AI-DECLARATION : Part of the handling of the errors was made using ai.
import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { INTERNAL_ERROR_MESSAGE } from '@app/constants/error.constants';
import { getErrorObject } from '@app/utils/error-handler.utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

function stringifyPayload(payload: unknown): string {
    try {
        return JSON.stringify(payload);
    } catch {
        return '[incapable de sérialiser le payload]';
    }
}

function formatEventName(eventName: string | symbol): string {
    return typeof eventName === 'symbol' ? eventName.toString() : eventName;
}

function getErrorMessage(error: ErrorSchema): string {
    return error.message || (error.messages ? error.messages.join(', ') : INTERNAL_ERROR_MESSAGE);
}

function buildEventErrorMessage(prefix: string, eventName: string | symbol, errorObject: ErrorSchema, payload: unknown): string {
    const eventNameForLogs = formatEventName(eventName);
    return `${prefix} pour "${eventNameForLogs}" (type=${errorObject.type}): ${getErrorMessage(errorObject)} | payload=${stringifyPayload(payload)}`;
}

function logEventRejection(
    logger: Logger,
    eventName: string | symbol,
    payload: unknown,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- We want to be able to handle any kind of thrown value, not just Error or ErrorSchema
    error: any,
): void {
    try {
        const errorObject = error.type ? (error as ErrorSchema) : getErrorObject(error);
        const message = buildEventErrorMessage("Rejection d'événement interne", eventName, errorObject, payload);
        const shouldWarn = errorObject.type !== ErrorType.Internal;

        if (shouldWarn) {
            logger.warn(message);
            return;
        }

        logger.error(message, error?.stack);
    } catch {
        const eventNameForLogs = formatEventName(eventName);
        const payloadString = stringifyPayload(payload);
        const loggingFailureMessage =
            `Erreur lors du logging d'une rejection pour l'événement "${eventNameForLogs}" ` + `avec le payload ${payloadString}.`;
        logger.error(loggingFailureMessage, error?.stack);
    }
}

export function emitAsyncWithErrorHandling<TPayload>(
    eventEmitter: EventEmitter2,
    logger: Logger,
    eventName: string | symbol,
    payload: TPayload,
): void {
    try {
        void eventEmitter.emitAsync(eventName, payload).catch((error) => logEventRejection(logger, eventName, payload, error));
    } catch (error) {
        logEventRejection(logger, eventName, payload, error);
    }
}

export async function emitAsyncWithErrorHandlingAndWait<TPayload>(
    eventEmitter: EventEmitter2,
    logger: Logger,
    eventName: string | symbol,
    payload: TPayload,
): Promise<void> {
    try {
        await eventEmitter.emitAsync(eventName, payload);
    } catch (error) {
        logEventRejection(logger, eventName, payload, error);
    }
}
