import { ValidatorConstraint, ValidatorConstraintInterface, registerDecorator, ValidatorOptions } from 'class-validator';
/**
 * Custom validator to check if the provided text is a base64 encoded image string.
 * e.g, data:image/png;base64,[some base64 data]...
 *
 * The validator does not check for the size of the image and if it's a valid image,
 * it only checks if the string is in the correct format.
 */

@ValidatorConstraint({ name: 'IsBase64Image', async: false })
export class Base64ImageValidator implements ValidatorConstraintInterface {
    validate(text: string) {
        const regex = /^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/;
        return regex.test(text);
    }

    defaultMessage() {
        return `Value is not a valid base64 encoded image string!`;
    }
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- Since this is used as a decorator, it must start with "Is"
export function IsBase64Image(validationOptions?: ValidatorOptions) {
    return function (object: object, propertyName: string) {
        registerDecorator({
            name: 'isBase64Image',
            target: object.constructor,
            propertyName,
            options: validationOptions,
            validator: Base64ImageValidator,
        });
    };
}
