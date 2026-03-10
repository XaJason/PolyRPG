import { registerDecorator, ValidationOptions, ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';

@ValidatorConstraint({ name: 'IsBase64Image', async: false })
export class Base64ImageValidator implements ValidatorConstraintInterface {
    public validate(text: string) {
        const regex = /^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/;
        return regex.test(text);
    }

    public defaultMessage() {
        return `La valeur n'est pas une chaine d'image encodee en base64 valide.`;
    }
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- Decorator will follow class-validator naming convention (PascalCase, ex: IsEmail)
export function IsBase64Image(validationOptions?: ValidationOptions) {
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
