import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';

import { GameMap, GameMapDocument } from '@app/model/database/game-map';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapValidationService } from '@app/services/game-map/game-map-validation.service';
import { DEFAULT_TILE_TYPE, MAP_SIZES_INFOS } from '@common/constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/map-sizes-infos.interface';
import { plainToInstance } from 'class-transformer';
import { isMongoId, validate } from 'class-validator';
import { ErrorType } from '@common/enum/error-type.enum';
import { ErrorSchema } from '@app/model/schema/error.schema';

@Injectable()
export class GameMapService {
    static readonly badMapIdFormatMessage = "Le format de l'identifiant de la carte de jeu est invalide.";
    static readonly gameMapNotFoundMessage = 'Impossible de trouver la carte de jeu';
    static readonly duplicateGameMapNameMessage = 'Une carte de jeu avec le même nom existe déjà.';
    static readonly invalidMapSizeMessage = (mapSize: string) => `La taille de la carte de jeu "${mapSize}" est invalide.`;

    /** AI Declaration used to generate the function to escape regex */
    private static escapeRegExp(value: string): string {
        return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    constructor(
        @InjectModel(GameMap.name) private readonly gameMapModel: Model<GameMapDocument>,
        private readonly gameMapValidationService: GameMapValidationService,
    ) {}

    async getAllGameMaps(): Promise<GameMapInfoDto[]> {
        try {
            const gameMaps = await this.gameMapModel.find({}).lean({ virtuals: ['id'] });
            return plainToInstance(GameMapInfoDto, gameMaps, { excludeExtraneousValues: true });
        } catch (error) {
            return Promise.reject(`Failed to get game maps: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMap(id: string): Promise<GameMapDto | null> {
        try {
            if (!isMongoId(id)) {
                return Promise.reject({ type: ErrorType.Validation, message: GameMapService.badMapIdFormatMessage } as ErrorSchema);
            }

            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] });
            return plainToInstance(GameMapDto, gameMap, { excludeExtraneousValues: true });
        } catch (error) {
            return Promise.reject(`Failed to get game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMapByName(name: string): Promise<GameMapDto | null> {
        try {
            const escapedName = GameMapService.escapeRegExp(name.trim());
            const gameMap = await this.gameMapModel.findOne({ name: { $regex: `^${escapedName}$`, $options: 'i' } }).lean({ virtuals: ['id'] });
            return plainToInstance(GameMapDto, gameMap, { excludeExtraneousValues: true });
        } catch (error) {
            return Promise.reject(`Failed to get game map by name: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getTemplateGameMap(mapSize: MapSize, gameType: GameType): Promise<GameMapTemplateDto> {
        const mapSizeConstant: MapSizeSetting = MAP_SIZES_INFOS[mapSize];

        if (!mapSizeConstant)
            return Promise.reject({ type: ErrorType.Validation, message: GameMapService.invalidMapSizeMessage(mapSize) } as ErrorSchema);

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
        const dtoErrors = await validate(plainToInstance(CreateGameMapDto, createGameMap, { excludeExtraneousValues: true }));
        if (dtoErrors.length > 0) {
            // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Return the errors
            return Promise.reject({
                type: ErrorType.Validation,
                messages: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')),
            } as ErrorSchema);
        }

        const validationErrors = this.gameMapValidationService.validateGameMap(createGameMap);
        if (validationErrors) {
            return Promise.reject(validationErrors);
        }

        try {
            const existingMap = await this.getGameMapByName(createGameMap.name);
            if (existingMap) {
                return Promise.reject({ type: ErrorType.Conflict, message: GameMapService.duplicateGameMapNameMessage } as ErrorSchema);
            }

            const gameMap: GameMap = {
                ...createGameMap,
                isVisible: false,
                lastModified: new Date(),
            };

            const created = await this.gameMapModel.create(gameMap);
            return created._id.toString();
        } catch (error) {
            return Promise.reject(`Failed to insert game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async deleteGameMap(id: string): Promise<void> {
        try {
            if (!isMongoId(id)) {
                return Promise.reject({ type: ErrorType.Validation, message: GameMapService.badMapIdFormatMessage } as ErrorSchema);
            }

            const res = await this.gameMapModel.deleteOne({
                _id: id,
            });
            if (res.deletedCount === 0) {
                return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage } as ErrorSchema);
            }
        } catch (error) {
            return Promise.reject(`Failed to delete game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async setGameMapVisibility(id: string, isVisible: boolean): Promise<void> {
        try {
            if (!isMongoId(id)) {
                return Promise.reject({ type: ErrorType.Validation, message: GameMapService.badMapIdFormatMessage } as ErrorSchema);
            }

            const res = await this.gameMapModel.updateOne({ _id: id }, { isVisible });
            if (res.matchedCount === 0) {
                return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage } as ErrorSchema);
            }
        } catch (error) {
            return Promise.reject(`Failed to change game map visibility: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async modifyGameMap(gameMap: UpdateGameMapDto): Promise<void> {
        const dtoErrors = await validate(plainToInstance(UpdateGameMapDto, gameMap, { excludeExtraneousValues: true }));
        if (dtoErrors.length > 0) {
            // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Return the errors
            return Promise.reject({
                type: ErrorType.Validation,
                messages: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')),
            } as ErrorSchema);
        }

        // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Merge with existing game map to get the full state for business validation
        const existingGameMap = await this.getGameMap(gameMap.id);
        if (!existingGameMap) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage } as ErrorSchema);
        }
        const fullGameMap = { ...existingGameMap, ...gameMap };

        const validationErrors = this.gameMapValidationService.validateGameMap(fullGameMap as CreateGameMapDto);
        if (validationErrors) {
            return Promise.reject(validationErrors);
        }

        const existingNameGameMap = await this.getGameMapByName(gameMap.name);
        if (existingNameGameMap && existingNameGameMap.id !== gameMap.id) {
            return Promise.reject({ type: ErrorType.Conflict, message: GameMapService.duplicateGameMapNameMessage } as ErrorSchema);
        }

        const filterQuery = { _id: gameMap.id };
        const updateData = { ...gameMap, lastModified: new Date(), isVisible: false };
        try {
            const res = await this.gameMapModel.updateOne(filterQuery, updateData);
            if (res.matchedCount === 0) {
                return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage } as ErrorSchema);
            }
        } catch (error) {
            return Promise.reject(`Failed to modify game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async setGameMapPreviewImage(gameMapPreview: GameMapPreviewResponseDto): Promise<void> {
        try {
            const errors = await validate(plainToInstance(GameMapPreviewResponseDto, gameMapPreview, { excludeExtraneousValues: true }));
            if (errors.length > 0) {
                return Promise.reject({
                    type: ErrorType.Validation,
                    messages: errors.map((e) => Object.values(e.constraints || {}).join(', ')),
                } as ErrorSchema);
            }

            const res = await this.gameMapModel.updateOne({ _id: gameMapPreview.id }, { previewImage: gameMapPreview.previewImage });
            if (res.matchedCount === 0) {
                return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage } as ErrorSchema);
            }
        } catch (error) {
            return Promise.reject(`Failed to set preview image: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMapPreviewImage(id: string): Promise<GameMapPreviewResponseDto | null> {
        try {
            if (!isMongoId(id)) {
                return Promise.reject({ type: ErrorType.Validation, message: GameMapService.badMapIdFormatMessage } as ErrorSchema);
            }

            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] });
            if (!gameMap) {
                return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage } as ErrorSchema);
            }
            if (!gameMap.previewImage) {
                return null;
            }
            return plainToInstance(GameMapPreviewResponseDto, gameMap, { excludeExtraneousValues: true });
        } catch (error) {
            return Promise.reject(`Failed to get preview image: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMapsByFilter(filters: GameMapFilters): Promise<GameMapInfoDto[]> {
        try {
            const filterQuery: FilterQuery<GameMapDocument> = {};
            if (filters.mapSize) {
                filterQuery.mapSize = filters.mapSize;
            }
            if (filters.gameType) {
                filterQuery.gameType = filters.gameType;
            }
            if (filters.isVisible !== undefined) {
                filterQuery.isVisible = filters.isVisible;
            }
            const gameMaps = await this.gameMapModel.find(filterQuery).lean({ virtuals: ['id'] });
            return plainToInstance(GameMapInfoDto, gameMaps, { excludeExtraneousValues: true });
        } catch (error) {
            return Promise.reject(`Failed to get game maps by filter: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
}
