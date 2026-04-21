import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { GameMapUpdatedPayload } from '@common/interface/socket-emit-payloads.interface';
import { FilterQuery, Query, Schema, Types, UpdateQuery } from 'mongoose';

const getMapIdFromValue = (value: unknown): string | undefined => {
    if (!value) {
        return undefined;
    }

    if (typeof value === 'string') {
        return value;
    }

    if (value instanceof Types.ObjectId) {
        return value.toString();
    }

    return undefined;
};

const getMapIdFromQuery = (query: FilterQuery<unknown>): string | undefined => {
    if (!query || typeof query !== 'object') {
        return undefined;
    }

    return getMapIdFromValue(query._id);
};

const getPreviewFormatValue = (value: unknown): PreviewFormat | undefined => {
    if (typeof value !== 'string') {
        return undefined;
    }

    const previewFormatValues = Object.values(PreviewFormat);
    return previewFormatValues.includes(value as PreviewFormat) ? (value as PreviewFormat) : undefined;
};

const getPreviewPayloadFromUpdate = (update: UpdateQuery<unknown> | undefined): Pick<GameMapUpdatedPayload, 'previewVersion' | 'previewFormat'> => {
    if (!update || typeof update !== 'object') {
        return {};
    }

    const updateSet = ('$set' in update ? update.$set : undefined) as Record<string, unknown> | undefined;
    const updatePreviewVersion = typeof update.previewVersion === 'string' ? update.previewVersion : undefined;
    const setPreviewVersion = updateSet && typeof updateSet.previewVersion === 'string' ? updateSet.previewVersion : undefined;
    const previewVersion = updatePreviewVersion ?? setPreviewVersion;

    const updatePreviewFormat = getPreviewFormatValue(update.previewFormat);
    const setPreviewFormat = updateSet ? getPreviewFormatValue(updateSet.previewFormat) : undefined;
    const previewFormat = updatePreviewFormat ?? setPreviewFormat;

    return {
        previewVersion,
        previewFormat,
    };
};

export const setupSchemaHooks = (schema: Schema, socketEmit: SocketEmitService): Schema => {
    schema.post('save', (savedDocument: { _id?: unknown; previewVersion?: unknown; previewFormat?: unknown }) => {
        const mapId = getMapIdFromValue(savedDocument._id);
        const previewVersion = typeof savedDocument.previewVersion === 'string' ? savedDocument.previewVersion : undefined;
        const previewFormat = getPreviewFormatValue(savedDocument.previewFormat);

        socketEmit.emitGameMapUpdate({ mapId, previewVersion, previewFormat });
    });

    const queryMethods = ['updateOne', 'findOneAndUpdate', 'deleteOne'] as const;
    queryMethods.forEach((method) => {
        schema.post(method, function () {
            // eslint-disable-next-line no-invalid-this
            const queryContext = this as Query<unknown, unknown>;
            const query = queryContext.getQuery() as FilterQuery<unknown>;
            const mapId = getMapIdFromQuery(query);
            const update = queryContext.getUpdate() as UpdateQuery<unknown> | undefined;
            const previewPayload = getPreviewPayloadFromUpdate(update);

            socketEmit.emitGameMapUpdate({ mapId, ...previewPayload });
        });
    });

    return schema;
};
