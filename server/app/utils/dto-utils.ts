import { ErrorSchema } from '@app/model/schema/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

export function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toDto<T, V>(dtoClass: new () => T, value: V): T {
    return plainToInstance(dtoClass, value, { excludeExtraneousValues: true });
}

export function toDtos<T, V>(dtoClass: new () => T, values: V[]): T[] {
    return plainToInstance(dtoClass, values, { excludeExtraneousValues: true });
}

export async function validateDto(dto: object): Promise<void> {
    const dtoErrors = await validate(dto);
    if (dtoErrors.length === 0) return Promise.resolve();

    return Promise.reject({
        type: ErrorType.Validation,
        messages: dtoErrors.map((error) => Object.values(error.constraints || {}).join(', ')),
    } as ErrorSchema);
}
