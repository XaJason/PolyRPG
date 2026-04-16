import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

export function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toDto<TDto, TInput>(dtoClass: new () => TDto, value: TInput): TDto {
    return plainToInstance(dtoClass, value, { excludeExtraneousValues: true });
}

export function toDtos<TDto, TInput>(dtoClass: new () => TDto, values: TInput[]): TDto[] {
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
