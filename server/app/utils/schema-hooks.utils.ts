import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { Schema } from 'mongoose';

export const setupSchemaHooks = (schema: Schema, generalGateway: GeneralGateway): Schema => {
    schema.post('save', () => {
        generalGateway.emitGameUpdate();
    });

    const queryMethods = ['updateOne', 'findOneAndUpdate', 'deleteOne'] as const;

    queryMethods.forEach((method) => {
        schema.post(method, () => {
            generalGateway.emitGameUpdate();
        });
    });

    return schema;
};
