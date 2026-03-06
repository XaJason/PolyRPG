import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorType } from '@common/enum/error-type.enum';
import { ErrorSchema } from '@app/model/schema/error.interface';

export class DtoHelper {
    /** AI Declaration used to generate the function to escape regex */
    static escapeRegExp(value: string): string {
        return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    static toDto<T, V>(dtoClass: new () => T, value: V): T {
        return plainToInstance(dtoClass, value, { excludeExtraneousValues: true });
    }

    static toDtos<T, V>(dtoClass: new () => T, values: V[]): T[] {
        return plainToInstance(dtoClass, values, { excludeExtraneousValues: true });
    }

    static async validateDto(dto: object): Promise<void> {
        const dtoErrors = await validate(dto);
        if (dtoErrors.length === 0) return Promise.resolve();
        // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Return the errors
        return Promise.reject({
            type: ErrorType.Validation,
            messages: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')),
        } as ErrorSchema);
    }
}
