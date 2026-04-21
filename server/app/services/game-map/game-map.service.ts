import { DUPLICATE_GAME_MAP_NAME_MESSAGE, GAME_MAP_NOT_FOUND_MESSAGE } from '@app/constants/game-map-errors.constants';
import { MAP_PREVIEW_INITIAL_VERSION } from '@app/constants/map-preview.constants';
import { GameMap, GameMapDocument } from '@app/game-map/game-map.schema';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapPreviewStorageService } from '@app/services/game-map/game-map-preview-storage.service';
import { GameMapValidationService } from '@app/services/game-map/validation/game-map-validation.service';
import { escapeRegExp, toDto, validateDto } from '@app/utils/dto-utils';
import { getInvalidMapSizeMessage, rejectGameMapError, validateMongoIdOrReject } from '@app/utils/game-map/game-map-errors.utils';
import { DEFAULT_TILE_TYPE, MAP_SIZES_INFOS } from '@common/common.constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { GameMapFilters, GameMapPreviewMetadata } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/map-sizes-infos.interface';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';

interface GameMapListProjection {
    _id: Types.ObjectId | string;
    name: string;
    description: string;
    mapSize: MapSize;
    gameType: GameType;
    isVisible: boolean;
    lastModified?: Date;
    previewVersion?: string;
    previewFormat?: PreviewFormat;
    previewUpdatedAt?: Date;
}

interface GameMapDetailProjection extends GameMapListProjection {
    tiles: GameMapDto['tiles'];
}

interface BuildPreviewUrlParams {
    mapId: string;
    previewVersion: string;
    previewFormat: PreviewFormat;
    origin?: string;
}

interface SetGameMapPreviewFileParams {
    id: string;
    fileBuffer: Buffer;
    mimeType: string;
    origin?: string;
}

@Injectable()
export class GameMapService {
    private readonly logger = new Logger(GameMapService.name);

    constructor(
        @InjectModel(GameMap.name) private readonly gameMapModel: Model<GameMapDocument>,
        private readonly gameMapValidationService: GameMapValidationService,
        private readonly previewStorageService: GameMapPreviewStorageService,
    ) {}

    async getAllGameMaps(origin?: string): Promise<GameMapInfoDto[]> {
        try {
            const gameMaps = await this.gameMapModel.find({}, this.buildGameMapListProjection()).lean();
            return gameMaps.map((gameMap) => this.toGameMapInfoDto(gameMap as GameMapListProjection, origin));
        } catch (error) {
            return this.rejectUserFacingError('Échec de la récupération des cartes de jeu.', error);
        }
    }

    async getGameMap(id: string, origin?: string): Promise<GameMapDto | null> {
        await validateMongoIdOrReject(id);

        try {
            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean();
            if (!gameMap) {
                return null;
            }

            return this.toGameMapDto(gameMap as GameMapDetailProjection, origin);
        } catch (error) {
            return this.rejectUserFacingError('Échec de la récupération de la carte de jeu.', error);
        }
    }

    async getGameMapByName(name: string, origin?: string): Promise<GameMapDto | null> {
        try {
            const escapedName = escapeRegExp(name.trim());
            const gameMap = await this.gameMapModel.findOne({ name: { $regex: `^${escapedName}$`, $options: 'i' } }).lean();
            if (!gameMap) {
                return null;
            }

            return this.toGameMapDto(gameMap as GameMapDetailProjection, origin);
        } catch (error) {
            return this.rejectUserFacingError('Échec de la récupération de la carte de jeu par nom.', error);
        }
    }

    async getTemplateGameMap(mapSize: MapSize, gameType: GameType): Promise<GameMapTemplateDto> {
        const mapSizeConstant: MapSizeSetting = MAP_SIZES_INFOS[mapSize];

        if (!mapSizeConstant) {
            return rejectGameMapError(ErrorType.Validation, getInvalidMapSizeMessage(mapSize));
        }

        return {
            mapSize,
            gameType,
            tiles: Array.from({ length: mapSizeConstant.size }, () =>
                Array.from({ length: mapSizeConstant.size }, () => ({ terrainType: DEFAULT_TILE_TYPE })),
            ),
        };
    }

    async addGameMap(createGameMap: CreateGameMapDto): Promise<string> {
        createGameMap = toDto(CreateGameMapDto, createGameMap);
        await validateDto(createGameMap);

        const validationErrors = this.gameMapValidationService.validateGameMap(createGameMap);
        if (validationErrors) {
            return Promise.reject(validationErrors);
        }

        try {
            const existingMap = await this.getGameMapByName(createGameMap.name);
            if (existingMap) {
                return rejectGameMapError(ErrorType.Conflict, DUPLICATE_GAME_MAP_NAME_MESSAGE);
            }

            const gameMapToPersist = {
                ...createGameMap,
                isVisible: false,
                lastModified: new Date(),
                previewVersion: MAP_PREVIEW_INITIAL_VERSION,
                previewFormat: PreviewFormat.Webp,
            };

            const created = await this.gameMapModel.create(gameMapToPersist);
            return created._id.toString();
        } catch (error) {
            return this.rejectUserFacingError("Échec de l'insertion de la carte de jeu.", error);
        }
    }

    async deleteGameMap(id: string): Promise<void> {
        await validateMongoIdOrReject(id);

        try {
            const result = await this.gameMapModel.deleteOne({ _id: id });
            if (result.deletedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }

            await this.previewStorageService.removeMapPreviewDirectory(id);
        } catch (error) {
            return this.rejectUserFacingError('Échec de la suppression de la carte de jeu.', error);
        }
    }

    async setGameMapVisibility(id: string, isVisible: boolean): Promise<void> {
        await validateMongoIdOrReject(id);

        try {
            const result = await this.gameMapModel.updateOne({ _id: id }, { isVisible });
            if (result.matchedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }
        } catch (error) {
            return this.rejectUserFacingError('Échec de la modification de la visibilité de la carte de jeu.', error);
        }
    }

    async modifyGameMap(gameMap: UpdateGameMapDto): Promise<void> {
        gameMap = toDto(UpdateGameMapDto, gameMap);
        await validateDto(gameMap);

        const existingGameMap = await this.getGameMap(gameMap.id);
        if (!existingGameMap) {
            return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
        }

        await this.validateModifiedGameMap(gameMap, existingGameMap);
        await this.persistModifiedGameMap(gameMap);
    }

    async setGameMapPreviewFile(params: SetGameMapPreviewFileParams): Promise<GameMapPreviewMetadata> {
        await validateMongoIdOrReject(params.id);

        try {
            const existingMap = await this.gameMapModel.findById(params.id).lean();
            if (!existingMap) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }

            const storedPreviewMetadata = await this.previewStorageService.saveMapPreviewFile({
                mapId: params.id,
                fileBuffer: params.fileBuffer,
                mimeType: params.mimeType,
            });

            const previewUpdatedAt = new Date();
            const updateResult = await this.gameMapModel.updateOne(
                { _id: params.id },
                {
                    previewVersion: storedPreviewMetadata.previewVersion,
                    previewFormat: storedPreviewMetadata.previewFormat,
                    previewUpdatedAt,
                    lastModified: previewUpdatedAt,
                },
            );
            if (updateResult.matchedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }

            return {
                previewVersion: storedPreviewMetadata.previewVersion,
                previewFormat: storedPreviewMetadata.previewFormat,
                previewUpdatedAt,
                previewUrl: this.buildPreviewUrl({
                    mapId: params.id,
                    previewVersion: storedPreviewMetadata.previewVersion,
                    previewFormat: storedPreviewMetadata.previewFormat,
                    origin: params.origin,
                }),
            };
        } catch (error) {
            return this.rejectUserFacingError("Échec de l'enregistrement de l'image de prévisualisation.", error);
        }
    }

    async hasGameMapPreview(id: string): Promise<boolean> {
        await validateMongoIdOrReject(id);

        try {
            const gameMap = await this.gameMapModel.findOne({ _id: id }, { previewVersion: 1, previewFormat: 1 }).lean();
            if (!gameMap) {
                return false;
            }

            const previewVersion = this.normalizePreviewVersion(gameMap.previewVersion);
            const previewFormat = this.normalizePreviewFormat(gameMap.previewFormat);
            return this.previewStorageService.hasMapPreviewFile({
                mapId: id,
                previewVersion,
                previewFormat,
            });
        } catch (error) {
            return this.rejectUserFacingError("Échec de la vérification de l'image de prévisualisation.", error);
        }
    }

    async getGameMapsByFilter(filters: GameMapFilters, origin?: string): Promise<GameMapInfoDto[]> {
        const filterQuery: FilterQuery<GameMapDocument> = {};
        if (filters.mapSize) {
            filterQuery.mapSize = filters.mapSize;
        }
        if (filters.gameType) {
            filterQuery.gameType = filters.gameType;
        }
        if (typeof filters.isVisible === 'boolean') {
            filterQuery.isVisible = filters.isVisible;
        }

        try {
            const gameMaps = await this.gameMapModel.find(filterQuery, this.buildGameMapListProjection()).lean();
            return gameMaps.map((gameMap) => this.toGameMapInfoDto(gameMap as GameMapListProjection, origin));
        } catch (error) {
            return this.rejectUserFacingError('Échec de la récupération des cartes de jeu par filtre.', error);
        }
    }

    private async validateModifiedGameMap(gameMap: UpdateGameMapDto, existingGameMap: GameMapDto): Promise<void> {
        const updateEntries = Object.entries(gameMap).filter(([, value]) => typeof value !== 'undefined');
        const fullGameMap = Object.assign({}, existingGameMap, Object.fromEntries(updateEntries));

        const validationErrors = this.gameMapValidationService.validateGameMap(fullGameMap as CreateGameMapDto);
        if (validationErrors) {
            return Promise.reject(validationErrors);
        }

        const existingNameGameMap = await this.getGameMapByName(gameMap.name);
        if (existingNameGameMap && existingNameGameMap.id !== gameMap.id) {
            return rejectGameMapError(ErrorType.Conflict, DUPLICATE_GAME_MAP_NAME_MESSAGE);
        }
    }

    private async persistModifiedGameMap(gameMap: UpdateGameMapDto): Promise<void> {
        const filterQuery: FilterQuery<GameMapDocument> = { _id: gameMap.id };
        const updateData: UpdateGameMapDto & { lastModified: Date; isVisible: boolean } = {
            ...gameMap,
            lastModified: new Date(),
            isVisible: false,
        };

        try {
            const result = await this.gameMapModel.updateOne(filterQuery, updateData);
            if (result.matchedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }
        } catch (error) {
            return this.rejectUserFacingError('Échec de la modification de la carte de jeu.', error);
        }
    }

    private buildPreviewUrl(params: BuildPreviewUrlParams): string {
        const relativeUrl = this.previewStorageService.buildPreviewRelativeUrl({
            mapId: params.mapId,
            previewVersion: params.previewVersion,
            previewFormat: params.previewFormat,
        });

        return params.origin ? `${params.origin}${relativeUrl}` : relativeUrl;
    }

    private buildGameMapListProjection(): Record<string, 1> {
        return {
            _id: 1,
            name: 1,
            description: 1,
            mapSize: 1,
            gameType: 1,
            isVisible: 1,
            lastModified: 1,
            previewVersion: 1,
            previewFormat: 1,
            previewUpdatedAt: 1,
        };
    }

    private getMapId(id: Types.ObjectId | string): string {
        return typeof id === 'string' ? id : id.toString();
    }

    private normalizePreviewVersion(previewVersion: string | undefined): string {
        return previewVersion && previewVersion.length > 0 ? previewVersion : MAP_PREVIEW_INITIAL_VERSION;
    }

    private normalizePreviewFormat(previewFormat: PreviewFormat | undefined): PreviewFormat {
        return previewFormat ?? PreviewFormat.Webp;
    }

    private hasUploadedPreview(previewVersion: string): boolean {
        return previewVersion !== MAP_PREVIEW_INITIAL_VERSION;
    }

    private toGameMapInfoDto(gameMap: GameMapListProjection, origin?: string): GameMapInfoDto {
        const mapId = this.getMapId(gameMap._id);
        const previewVersion = this.normalizePreviewVersion(gameMap.previewVersion);
        const previewFormat = this.normalizePreviewFormat(gameMap.previewFormat);

        return {
            id: mapId,
            name: gameMap.name,
            description: gameMap.description,
            mapSize: gameMap.mapSize,
            gameType: gameMap.gameType,
            isVisible: gameMap.isVisible,
            lastModified: gameMap.lastModified,
            previewVersion,
            previewFormat,
            previewUpdatedAt: gameMap.previewUpdatedAt,
            previewUrl: this.hasUploadedPreview(previewVersion) ? this.buildPreviewUrl({ mapId, previewVersion, previewFormat, origin }) : '',
        };
    }

    private toGameMapDto(gameMap: GameMapDetailProjection, origin?: string): GameMapDto {
        const mapId = this.getMapId(gameMap._id);
        const previewVersion = this.normalizePreviewVersion(gameMap.previewVersion);
        const previewFormat = this.normalizePreviewFormat(gameMap.previewFormat);

        return {
            id: mapId,
            name: gameMap.name,
            description: gameMap.description,
            mapSize: gameMap.mapSize,
            gameType: gameMap.gameType,
            isVisible: gameMap.isVisible,
            lastModified: gameMap.lastModified,
            tiles: gameMap.tiles,
            previewVersion,
            previewFormat,
            previewUpdatedAt: gameMap.previewUpdatedAt,
            previewUrl: this.hasUploadedPreview(previewVersion) ? this.buildPreviewUrl({ mapId, previewVersion, previewFormat, origin }) : '',
        };
    }

    private rejectUserFacingError(userMessageFr: string, error: unknown): Promise<never> {
        const details = error instanceof Error ? error.message : String(error);
        this.logger.error(`${userMessageFr} Détails: ${details}`);
        return Promise.reject(userMessageFr);
    }
}
