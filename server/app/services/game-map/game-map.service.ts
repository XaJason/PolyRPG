import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';

import { DUPLICATE_GAME_MAP_NAME_MESSAGE, GAME_MAP_NOT_FOUND_MESSAGE } from '@app/constants/game-map-errors.constants';
import { GameMap, GameMapDocument } from '@app/model/database/game-map';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { FullGameMap } from '@app/model/schema/full-game-map.interface';
import { getInvalidMapSizeMessage, rejectGameMapError, validateMongoIdOrReject } from '@app/services/game-map/game-map-errors.utils';
import { GameMapValidationService } from '@app/services/game-map/validation/game-map-validation.service';
import { escapeRegExp, toDto, toDtos, validateDto } from '@app/utils/dto-utils';
import { DEFAULT_TILE_TYPE, MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/map-sizes-infos.interface';

@Injectable()
export class GameMapService {
    private readonly logger = new Logger(GameMapService.name);

    constructor(
        @InjectModel(GameMap.name) private readonly gameMapModel: Model<GameMapDocument>,
        private readonly gameMapValidationService: GameMapValidationService,
    ) {}

    async getAllGameMaps(): Promise<GameMapInfoDto[]> {
        try {
            const gameMaps = await this.gameMapModel.find({}).lean({ virtuals: ['id'] });
            return toDtos(GameMapInfoDto, gameMaps);
        } catch (error) {
            return this.rejectUserFacingError('Échec de la récupération des cartes de jeu.', 'Failed to fetch game maps.', error);
        }
    }

    async getGameMap(id: string): Promise<GameMapDto | null> {
        await validateMongoIdOrReject(id);

        try {
            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] });
            return toDto(GameMapDto, gameMap);
        } catch (error) {
            return this.rejectUserFacingError('Échec de la récupération de la carte de jeu.', `Failed to fetch game map by id: ${id}.`, error);
        }
    }

    async getGameMapByName(name: string): Promise<GameMapDto | null> {
        try {
            const escapedName = escapeRegExp(name.trim());
            const gameMap = await this.gameMapModel.findOne({ name: { $regex: `^${escapedName}$`, $options: 'i' } }).lean({ virtuals: ['id'] });
            return toDto(GameMapDto, gameMap);
        } catch (error) {
            return this.rejectUserFacingError(
                'Échec de la récupération de la carte de jeu par nom.',
                `Failed to fetch game map by name: ${name}.`,
                error,
            );
        }
    }

    async getTemplateGameMap(mapSize: MapSize, gameType: GameType): Promise<GameMapTemplateDto> {
        const mapSizeConstant: MapSizeSetting = MAP_SIZES_INFOS[mapSize];

        if (!mapSizeConstant) return rejectGameMapError(ErrorType.Validation, getInvalidMapSizeMessage(mapSize));

        const template: GameMapTemplateDto = {
            mapSize,
            gameType,
            tiles: Array.from({ length: mapSizeConstant.size }, () =>
                Array.from({ length: mapSizeConstant.size }, () => ({ terrainType: DEFAULT_TILE_TYPE })),
            ),
        };

        return template;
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

            const gameMap: Omit<FullGameMap, 'id' | 'previewImage'> = {
                ...createGameMap,
                isVisible: false,
                lastModified: new Date(),
            };

            const created = await this.gameMapModel.create(gameMap);
            return created._id.toString();
        } catch (error) {
            return this.rejectUserFacingError(
                "Échec de l'insertion de la carte de jeu.",
                `Failed to insert game map with name: ${createGameMap.name}.`,
                error,
            );
        }
    }

    async deleteGameMap(id: string): Promise<void> {
        await validateMongoIdOrReject(id);

        try {
            const res = await this.gameMapModel.deleteOne({
                _id: id,
            });
            if (res.deletedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }
        } catch (error) {
            return this.rejectUserFacingError('Échec de la suppression de la carte de jeu.', `Failed to delete game map by id: ${id}.`, error);
        }
    }

    async setGameMapVisibility(id: string, isVisible: boolean): Promise<void> {
        await validateMongoIdOrReject(id);

        try {
            const res = await this.gameMapModel.updateOne({ _id: id }, { isVisible });
            if (res.matchedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }
        } catch (error) {
            return this.rejectUserFacingError(
                'Échec de la modification de la visibilité de la carte de jeu.',
                `Failed to update visibility for game map id: ${id}.`,
                error,
            );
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

    private async validateModifiedGameMap(gameMap: UpdateGameMapDto, existingGameMap: GameMapDto): Promise<void> {
        // AI Usage Declaration : Used to create the fullGameMap object with the updated fields.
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
            const res = await this.gameMapModel.updateOne(filterQuery, updateData);
            if (res.matchedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }
        } catch (error) {
            return this.rejectUserFacingError('Échec de la modification de la carte de jeu.', `Failed to update game map id: ${gameMap.id}.`, error);
        }
    }

    async setGameMapPreviewImage(gameMapPreview: GameMapPreviewResponseDto): Promise<void> {
        gameMapPreview = toDto(GameMapPreviewResponseDto, gameMapPreview);
        await validateDto(gameMapPreview);

        try {
            const res = await this.gameMapModel.updateOne({ _id: gameMapPreview.id }, { previewImage: gameMapPreview.previewImage });
            if (res.matchedCount === 0) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }
        } catch (error) {
            return this.rejectUserFacingError(
                "Échec de la définition de l'image de prévisualisation.",
                `Failed to set preview image for game map id: ${gameMapPreview.id}.`,
                error,
            );
        }
    }

    async getGameMapPreviewImage(id: string): Promise<GameMapPreviewResponseDto | null> {
        await validateMongoIdOrReject(id);

        try {
            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] });
            if (!gameMap) {
                return rejectGameMapError(ErrorType.NotFound, GAME_MAP_NOT_FOUND_MESSAGE);
            }

            if (!gameMap.previewImage) {
                return null;
            }

            return toDto(GameMapPreviewResponseDto, gameMap);
        } catch (error) {
            return this.rejectUserFacingError(
                "Échec de la récupération de l'image de prévisualisation.",
                `Failed to fetch preview image for game map id: ${id}.`,
                error,
            );
        }
    }

    async getGameMapsByFilter(filters: GameMapFilters): Promise<GameMapInfoDto[]> {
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
            const gameMaps = await this.gameMapModel.find(filterQuery).lean({ virtuals: ['id'] });
            return toDtos(GameMapInfoDto, gameMaps);
        } catch (error) {
            return this.rejectUserFacingError(
                'Échec de la récupération des cartes de jeu par filtre.',
                'Failed to fetch game maps by filters.',
                error,
            );
        }
    }

    private rejectUserFacingError(userMessageFr: string, internalMessageEn: string, error: unknown): Promise<never> {
        const details = error instanceof Error ? error.message : String(error);
        this.logger.error(`${internalMessageEn} Details: ${details}`);
        return Promise.reject(userMessageFr);
    }
}
