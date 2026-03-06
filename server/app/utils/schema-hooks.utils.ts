import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { Schema } from 'mongoose';

export const setupSchemaHooks = (schema: Schema, socketEmit: SocketEmitService): Schema => {
    schema.post('save', () => {
        socketEmit.emitGameMapUpdate();
    });

    const queryMethods = ['updateOne', 'findOneAndUpdate', 'deleteOne'] as const;

    queryMethods.forEach((method) => {
        schema.post(method, () => {
            socketEmit.emitGameMapUpdate();
        });
    });

    return schema;
};
