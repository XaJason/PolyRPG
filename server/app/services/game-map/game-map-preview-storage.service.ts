import { MAP_PREVIEW_STATIC_ROOT_DIR } from '@app/constants/map-preview.constants';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { constants as fsConstants } from 'fs';
import { access, mkdir, rm, writeFile } from 'fs/promises';
import { join, resolve } from 'path';

interface SaveGeneratedMapPreviewParams {
    mapId: string;
    fileBuffer: Buffer;
    previewFormat: PreviewFormat;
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

    async saveGeneratedMapPreview(params: SaveGeneratedMapPreviewParams): Promise<StoredMapPreviewMetadata> {
        const previewVersion = this.generatePreviewVersion(params.fileBuffer);
        const mapPreviewDirectory = this.getMapPreviewDirectory(params.mapId);

        await rm(mapPreviewDirectory, { recursive: true, force: true });
        await mkdir(mapPreviewDirectory, { recursive: true });

        const previewFilePath = this.getPreviewFilePath({
            mapId: params.mapId,
            previewFormat: params.previewFormat,
            previewVersion,
        });
        await writeFile(previewFilePath, params.fileBuffer);

        return {
            previewVersion,
            previewFormat: params.previewFormat,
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

    private generatePreviewVersion(fileBuffer: Buffer): string {
        return createHash('sha256').update(fileBuffer).digest('hex').slice(0, 16);
    }

    private getPreviewFilePath(params: MapPreviewPathParams): string {
        const previewFileName = `${params.previewVersion}.${params.previewFormat}`;
        return join(this.getMapPreviewDirectory(params.mapId), previewFileName);
    }

    private getMapPreviewDirectory(mapId: string): string {
        return join(this.previewsRootDir, mapId);
    }
}
