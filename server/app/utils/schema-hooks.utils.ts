import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { Schema } from 'mongoose';

export const setupSchemaHooks = (schema: Schema, socketEmit: SocketEmitService): Schema => {
    schema.post('save', () => {
        socketEmit.emitGameMapUpdate();
    });

    const queryMethods = ['save', 'updateOne', 'findOneAndUpdate', 'deleteOne'] as const;

    for (const method of queryMethods) {
        schema.post(method, () => {
            socketEmit.emitGameMapUpdate();
        });
    }

    return schema;
};
