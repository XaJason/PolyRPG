import { MAP_PREVIEW_MIME_TYPE_TO_FORMAT, MAP_PREVIEW_STATIC_ROOT_DIR } from '@app/constants/map-preview.constants';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { constants as fsConstants } from 'fs';
import { access, mkdir, rm, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

interface SaveMapPreviewFileParams {
    mapId: string;
    fileBuffer: Buffer;
    mimeType: string;
}

export interface StoredMapPreviewMetadata {
    previewVersion: string;
    previewFormat: PreviewFormat;
}

interface MapPreviewPathParams {
    mapId: string;
    previewVersion: string;
    previewFormat: PreviewFormat;
}

@Injectable()
export class GameMapPreviewStorageService {
    private readonly previewsRootDir = resolve(process.cwd(), MAP_PREVIEW_STATIC_ROOT_DIR);

    getStaticRootDir(): string {
        return this.previewsRootDir;
    }

    buildPreviewRelativeUrl(params: MapPreviewPathParams): string {
        const previewPath = `${params.previewVersion}.${params.previewFormat}`;
        return `/map-previews/${params.mapId}/${previewPath}`;
    }

    async saveMapPreviewFile(params: SaveMapPreviewFileParams): Promise<StoredMapPreviewMetadata> {
        const previewFormat = this.resolvePreviewFormat(params.mimeType);
        const previewVersion = this.generatePreviewVersion();
        const mapPreviewDirectory = this.getMapPreviewDirectory(params.mapId);

        await rm(mapPreviewDirectory, { recursive: true, force: true });
        await mkdir(mapPreviewDirectory, { recursive: true });

        const previewFilePath = this.getPreviewFilePath({
            mapId: params.mapId,
            previewFormat,
            previewVersion,
        });
        await writeFile(previewFilePath, params.fileBuffer);

        return {
            previewVersion,
            previewFormat,
        };
    }

    async hasMapPreviewFile(params: MapPreviewPathParams): Promise<boolean> {
        if (!params.previewVersion) {
            return false;
        }

        const previewFilePath = this.getPreviewFilePath(params);
        try {
            await access(previewFilePath, fsConstants.F_OK);
            return true;
        } catch {
            return false;
        }
    }

    async removeMapPreviewDirectory(mapId: string): Promise<void> {
        await rm(this.getMapPreviewDirectory(mapId), { recursive: true, force: true });
    }

    private resolvePreviewFormat(mimeType: string): PreviewFormat {
        const normalizedMimeType = mimeType.toLowerCase();
        const previewFormat = MAP_PREVIEW_MIME_TYPE_TO_FORMAT[normalizedMimeType];

        if (!previewFormat) {
            throw new BadRequestException("Le format de l'image de prévisualisation n'est pas supporté.");
        }

        return previewFormat;
    }

    private generatePreviewVersion(): string {
        return randomUUID().replace(/-/g, '');
    }

    private getPreviewFilePath(params: MapPreviewPathParams): string {
        const previewFileName = `${params.previewVersion}.${params.previewFormat}`;
        return join(this.getMapPreviewDirectory(params.mapId), previewFileName);
    }

    private getMapPreviewDirectory(mapId: string): string {
        return join(this.previewsRootDir, mapId);
    }
}
