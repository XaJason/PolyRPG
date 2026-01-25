import { registerDecorator, ValidationOptions, ValidatorConstraintInterface, ValidatorConstraint } from 'class-validator';
import { TileType } from '@common/enum/tile-type.enum';
/**
 * Custom validator to check if a value is a 2D array of TileType enum values.
 *
 * e.g, [[TileType.Grass, TileType.Water], [TileType.Mountain, TileType.Forest]]
 */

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

// eslint-disable-next-line @typescript-eslint/naming-convention -- Since this is used as a decorator, it must start with "Is"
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
