import { MAP_PREVIEW_DEFAULT_FORMAT, MAP_PREVIEW_INITIAL_VERSION } from '@app/constants/map-preview.constants';
import { GameMap, GameMapDocument } from '@app/game-map/game-map.schema';
import { GameMapPreviewStorageService, StoredMapPreviewMetadata } from '@app/services/game-map/game-map-preview-storage.service';
import { resolveGameAssetAbsolutePath } from '@app/utils/game-assets/game-assets-path.utils';
import { PREVIEW_IMAGE_CONFIG } from '@common/common.constants';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { GameMapPreviewMetadata } from '@common/interface/game-map.interface';
import { Tile } from '@common/interface/tile.interface';
import { OBJECT_ASSETS_MANIFEST } from '@game-assets/manifest/object-assets.manifest';
import { TERRAIN_ASSETS_MANIFEST } from '@game-assets/manifest/terrain-assets.manifest';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import sharp from 'sharp';

interface GameMapPreviewDocument {
    _id: Types.ObjectId | string;
    tiles: Tile[][];
    previewVersion?: string;
    previewFormat?: PreviewFormat;
}

interface BuildPreviewUrlParams {
    mapId: string;
    previewVersion: string;
    previewFormat: PreviewFormat;
    origin?: string;
}

interface RegenerateAllPreviewsParams {
    missingOnly: boolean;
}

export interface PreviewRegenerationSummary {
    scannedMaps: number;
    missingPreviews: number;
    regeneratedPreviews: number;
    failures: number;
}

interface PreviewCompositeEntry {
    input: Buffer;
    top: number;
    left: number;
}

@Injectable()
export class GameMapPreviewService {
    private readonly logger = new Logger(GameMapPreviewService.name);

    constructor(
        @InjectModel(GameMap.name) private readonly gameMapModel: Model<GameMapDocument>,
        private readonly previewStorageService: GameMapPreviewStorageService,
    ) {}

    async regeneratePreviewForMap(mapId: string, origin?: string): Promise<GameMapPreviewMetadata | null> {
        const mapDocument = await this.gameMapModel.findOne({ _id: mapId }, { _id: 1, tiles: 1, previewVersion: 1, previewFormat: 1 }).lean();
        if (!mapDocument) {
            return null;
        }

        const mapPreviewDocument = mapDocument as unknown as GameMapPreviewDocument;
        return this.generateAndPersistPreview(mapPreviewDocument, origin);
    }

    async regenerateAllPreviews(params: RegenerateAllPreviewsParams): Promise<PreviewRegenerationSummary> {
        const allMaps = await this.gameMapModel.find({}, { _id: 1, tiles: 1, previewVersion: 1, previewFormat: 1 }).lean();

        const summary: PreviewRegenerationSummary = {
            scannedMaps: allMaps.length,
            missingPreviews: 0,
            regeneratedPreviews: 0,
            failures: 0,
        };

        for (const gameMap of allMaps as unknown as GameMapPreviewDocument[]) {
            try {
                const shouldRegenerate = await this.shouldRegeneratePreview(gameMap, params.missingOnly);
                if (!shouldRegenerate) {
                    continue;
                }

                if (params.missingOnly) {
                    summary.missingPreviews += 1;
                }

                await this.generateAndPersistPreview(gameMap);
                summary.regeneratedPreviews += 1;
            } catch (error) {
                summary.failures += 1;
                const mapId = this.getMapId(gameMap._id);
                const details = error instanceof Error ? error.message : String(error);
                this.logger.error(`Failed to regenerate preview for map ${mapId}. Details: ${details}`);
            }
        }

        return summary;
    }

    async hasPreviewForMap(params: { mapId: string; previewVersion?: string; previewFormat?: PreviewFormat }): Promise<boolean> {
        const previewVersion = this.normalizePreviewVersion(params.previewVersion);
        const previewFormat = this.normalizePreviewFormat(params.previewFormat);
        return this.previewStorageService.hasMapPreviewFile({
            mapId: params.mapId,
            previewVersion,
            previewFormat,
        });
    }

    buildPreviewRelativeUrl(params: { mapId: string; previewVersion: string; previewFormat: PreviewFormat }): string {
        return this.previewStorageService.buildPreviewRelativeUrl(params);
    }

    async removePreviewDirectory(mapId: string): Promise<void> {
        await this.previewStorageService.removeMapPreviewDirectory(mapId);
    }

    private async shouldRegeneratePreview(gameMap: GameMapPreviewDocument, missingOnly: boolean): Promise<boolean> {
        if (!missingOnly) {
            return true;
        }

        const mapId = this.getMapId(gameMap._id);
        const previewVersion = this.normalizePreviewVersion(gameMap.previewVersion);
        const previewFormat = this.normalizePreviewFormat(gameMap.previewFormat);

        if (!this.hasUploadedPreview(previewVersion)) {
            return true;
        }

        return !(await this.previewStorageService.hasMapPreviewFile({
            mapId,
            previewVersion,
            previewFormat,
        }));
    }

    private async generateAndPersistPreview(gameMap: GameMapPreviewDocument, origin?: string): Promise<GameMapPreviewMetadata> {
        const mapId = this.getMapId(gameMap._id);
        const previewBuffer = await this.renderPreviewBuffer(gameMap.tiles);
        const storedPreview = await this.previewStorageService.saveGeneratedMapPreview({
            mapId,
            fileBuffer: previewBuffer,
            previewFormat: MAP_PREVIEW_DEFAULT_FORMAT,
        });

        const previewUpdatedAt = new Date();
        await this.gameMapModel.updateOne(
            { _id: mapId },
            {
                previewVersion: storedPreview.previewVersion,
                previewFormat: storedPreview.previewFormat,
                previewUpdatedAt,
            },
        );

        return this.toPreviewMetadata(mapId, storedPreview, previewUpdatedAt, origin);
    }

    private toPreviewMetadata(
        mapId: string,
        storedPreview: StoredMapPreviewMetadata,
        previewUpdatedAt: Date,
        origin?: string,
    ): GameMapPreviewMetadata {
        return {
            previewVersion: storedPreview.previewVersion,
            previewFormat: storedPreview.previewFormat,
            previewUpdatedAt,
            previewUrl: this.buildPreviewUrl({
                mapId,
                previewVersion: storedPreview.previewVersion,
                previewFormat: storedPreview.previewFormat,
                origin,
            }),
        };
    }

    private buildPreviewUrl(params: BuildPreviewUrlParams): string {
        const relativeUrl = this.previewStorageService.buildPreviewRelativeUrl({
            mapId: params.mapId,
            previewVersion: params.previewVersion,
            previewFormat: params.previewFormat,
        });

        return params.origin ? `${params.origin}${relativeUrl}` : relativeUrl;
    }

    private async renderPreviewBuffer(tiles: Tile[][]): Promise<Buffer> {
        const gridSize = Math.max(tiles.length, 1);
        const tileSize = Math.max(1, Math.floor(PREVIEW_IMAGE_CONFIG.resolution / gridSize));
        const imageSize = tileSize * gridSize;
        const textureBufferCache = new Map<string, Promise<Buffer>>();
        const composites: PreviewCompositeEntry[] = [];

        for (let rowIndex = 0; rowIndex < tiles.length; rowIndex += 1) {
            const row = tiles[rowIndex];
            for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
                const tile = row[columnIndex];
                await this.appendTerrainComposite(composites, textureBufferCache, tile, rowIndex, columnIndex, tileSize);
            }
        }

        for (let rowIndex = 0; rowIndex < tiles.length; rowIndex += 1) {
            const row = tiles[rowIndex];
            for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
                const tile = row[columnIndex];
                await this.appendObjectComposites(composites, textureBufferCache, tile, rowIndex, columnIndex, tileSize);
            }
        }

        return sharp({
            create: {
                width: imageSize,
                height: imageSize,
                channels: 4,
                background: { r: 0, g: 0, b: 0, alpha: 0 },
            },
        })
            .composite(composites)
            .webp({ quality: Math.round(PREVIEW_IMAGE_CONFIG.quality * 100) })
            .toBuffer();
    }

    private async appendTerrainComposite(
        composites: PreviewCompositeEntry[],
        textureBufferCache: Map<string, Promise<Buffer>>,
        tile: Tile,
        rowIndex: number,
        columnIndex: number,
        tileSize: number,
    ): Promise<void> {
        const terrainManifest = TERRAIN_ASSETS_MANIFEST[tile.terrainType];
        if (!terrainManifest) {
            return;
        }

        const terrainBuffer = await this.getResizedTextureBuffer(textureBufferCache, terrainManifest.assetRelativePath, tileSize, tileSize);

        composites.push({
            input: terrainBuffer,
            top: rowIndex * tileSize,
            left: columnIndex * tileSize,
        });
    }

    private async appendObjectComposites(
        composites: PreviewCompositeEntry[],
        textureBufferCache: Map<string, Promise<Buffer>>,
        tile: Tile,
        rowIndex: number,
        columnIndex: number,
        tileSize: number,
    ): Promise<void> {
        if (!tile.object) {
            return;
        }

        if (tile.object.origin && (tile.object.origin.x !== columnIndex || tile.object.origin.y !== rowIndex)) {
            return;
        }

        const objectManifest = OBJECT_ASSETS_MANIFEST[tile.object.type];
        if (!objectManifest) {
            return;
        }

        if (objectManifest.tiledAssetRelativePaths?.length) {
            const originX = columnIndex;
            const originY = rowIndex;

            for (let objectRowIndex = 0; objectRowIndex < objectManifest.tiledAssetRelativePaths.length; objectRowIndex += 1) {
                const objectRow = objectManifest.tiledAssetRelativePaths[objectRowIndex];
                for (let objectColumnIndex = 0; objectColumnIndex < objectRow.length; objectColumnIndex += 1) {
                    const quadrantAssetRelativePath = objectRow[objectColumnIndex];
                    const quadrantBuffer = await this.getResizedTextureBuffer(textureBufferCache, quadrantAssetRelativePath, tileSize, tileSize);

                    composites.push({
                        input: quadrantBuffer,
                        top: (originY + objectRowIndex) * tileSize,
                        left: (originX + objectColumnIndex) * tileSize,
                    });
                }
            }

            return;
        }

        const objectPixelSize = tileSize * objectManifest.tileSize;
        const objectBuffer = await this.getResizedTextureBuffer(
            textureBufferCache,
            objectManifest.assetRelativePath,
            objectPixelSize,
            objectPixelSize,
        );

        composites.push({
            input: objectBuffer,
            top: rowIndex * tileSize,
            left: columnIndex * tileSize,
        });
    }

    private async getResizedTextureBuffer(
        textureBufferCache: Map<string, Promise<Buffer>>,
        assetRelativePath: string,
        width: number,
        height: number,
    ): Promise<Buffer> {
        const cacheKey = `${assetRelativePath}|${width}|${height}`;
        let cachedBuffer = textureBufferCache.get(cacheKey);

        if (!cachedBuffer) {
            cachedBuffer = sharp(resolveGameAssetAbsolutePath(assetRelativePath)).resize(width, height, { fit: 'fill' }).toBuffer();
            textureBufferCache.set(cacheKey, cachedBuffer);
        }

        return cachedBuffer;
    }

    private hasUploadedPreview(previewVersion: string): boolean {
        return previewVersion !== MAP_PREVIEW_INITIAL_VERSION;
    }

    private normalizePreviewVersion(previewVersion: string | undefined): string {
        return previewVersion && previewVersion.length > 0 ? previewVersion : MAP_PREVIEW_INITIAL_VERSION;
    }

    private normalizePreviewFormat(previewFormat: PreviewFormat | undefined): PreviewFormat {
        return previewFormat ?? MAP_PREVIEW_DEFAULT_FORMAT;
    }

    private getMapId(mapId: Types.ObjectId | string): string {
        return typeof mapId === 'string' ? mapId : mapId.toString();
    }
}
