import {
    registerDecorator,
    ValidationOptions,
    ValidatorConstraintInterface,
    ValidatorConstraint,
} from 'class-validator';
import { TileType } from '@common/enum/tile-type.enum';

@ValidatorConstraint({ name: 'IsTileMatrix', async: false })
export class TileMatrixValidator implements ValidatorConstraintInterface {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Since this is a validator, we cannot type the value
    validate(value: any) {
        if (!Array.isArray(value)) return false;
        return value.every((row) => Array.isArray(row) && row.every((cell) => Object.values(TileType).includes(cell)));
    }

    defaultMessage() {
        return 'tiles must be a 2D array of TileType enum values';
    }
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- Decorator will follow class-validator naming convention (PascalCase, ex: IsEmail)
export function IsTileMatrix(validationOptions?: ValidationOptions) {
    return function (object: object, propertyName: string) {
        registerDecorator({
            name: 'isTileMatrix',
            target: object.constructor,
            propertyName,
            options: validationOptions,
            validator: TileMatrixValidator,
        });
    };
}
