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
import { ErrorSchema } from '@app/model/schema/error.interface';
import { FullGameMap } from '@app/model/schema/full-game-map.interface';
import { GameMapValidationService } from '@app/services/game-map/game-map-validation.service';
import { DtoHelper } from '@app/utils/dto-helper.util';
import { DEFAULT_TILE_TYPE, MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/map-sizes-infos.interface';
import { isMongoId } from 'class-validator';

@Injectable()
export class GameMapService {
    static readonly badMapIdFormatMessage = "Le format de l'identifiant de la carte de jeu est invalide.";
    static readonly gameMapNotFoundMessage = 'Impossible de trouver la carte de jeu';
    static readonly duplicateGameMapNameMessage = 'Une carte de jeu avec le même nom existe déjà.';
    static readonly invalidMapSizeMessage = (mapSize: string) => `La taille de la carte de jeu "${mapSize}" est invalide.`;

    private static createError(type: ErrorType, message: string): ErrorSchema {
        return { type, message };
    }

    private static rejectError(type: ErrorType, message: string): Promise<never> {
        return Promise.reject(GameMapService.createError(type, message));
    }

    private static validateMongoId(id: string): Promise<void> {
        if (isMongoId(id)) return Promise.resolve();
        return GameMapService.rejectError(ErrorType.Validation, GameMapService.badMapIdFormatMessage);
    }

    constructor(
        @InjectModel(GameMap.name) private readonly gameMapModel: Model<GameMapDocument>,
        private readonly gameMapValidationService: GameMapValidationService,
    ) {}

    async getAllGameMaps(): Promise<GameMapInfoDto[]> {
        try {
            const gameMaps = await this.gameMapModel.find({}).lean({ virtuals: ['id'] });
            return DtoHelper.toDtos(GameMapInfoDto, gameMaps);
        } catch (error) {
            return Promise.reject(`Echec de la recuperation des cartes de jeu : ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMap(id: string): Promise<GameMapDto | null> {
        await GameMapService.validateMongoId(id);

        try {
            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] });
            return DtoHelper.toDto(GameMapDto, gameMap);
        } catch (error) {
            return Promise.reject(`Echec de la recuperation de la carte de jeu : ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMapByName(name: string): Promise<GameMapDto | null> {
        try {
            const escapedName = DtoHelper.escapeRegExp(name.trim());
            const gameMap = await this.gameMapModel.findOne({ name: { $regex: `^${escapedName}$`, $options: 'i' } }).lean({ virtuals: ['id'] });
            return DtoHelper.toDto(GameMapDto, gameMap);
        } catch (error) {
            return Promise.reject(`Echec de la recuperation de la carte de jeu par nom : ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getTemplateGameMap(mapSize: MapSize, gameType: GameType): Promise<GameMapTemplateDto> {
        const mapSizeConstant: MapSizeSetting = MAP_SIZES_INFOS[mapSize];

        if (!mapSizeConstant) return GameMapService.rejectError(ErrorType.Validation, GameMapService.invalidMapSizeMessage(mapSize));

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
        createGameMap = DtoHelper.toDto(CreateGameMapDto, createGameMap);

        await DtoHelper.validateDto(createGameMap);

        const validationErrors = this.gameMapValidationService.validateGameMap(createGameMap);
        if (validationErrors) {
            return Promise.reject(validationErrors);
        }

        try {
            const existingMap = await this.getGameMapByName(createGameMap.name);
            if (existingMap) {
                return GameMapService.rejectError(ErrorType.Conflict, GameMapService.duplicateGameMapNameMessage);
            }

            const gameMap: Omit<FullGameMap, 'id' | 'previewImage'> = {
                ...createGameMap,
                isVisible: false,
                lastModified: new Date(),
            };

            const created = await this.gameMapModel.create(gameMap);
            return created._id.toString();
        } catch (error) {
            return Promise.reject(`Echec de l'insertion de la carte de jeu : ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async deleteGameMap(id: string): Promise<void> {
        await GameMapService.validateMongoId(id);

        try {
            const res = await this.gameMapModel.deleteOne({
                _id: id,
            });
            if (res.deletedCount === 0) {
                return GameMapService.rejectError(ErrorType.NotFound, GameMapService.gameMapNotFoundMessage);
            }
        } catch (error) {
            return Promise.reject(`Echec de la suppression de la carte de jeu : ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async setGameMapVisibility(id: string, isVisible: boolean): Promise<void> {
        await GameMapService.validateMongoId(id);

        try {
            const res = await this.gameMapModel.updateOne({ _id: id }, { isVisible });
            if (res.matchedCount === 0) {
                return GameMapService.rejectError(ErrorType.NotFound, GameMapService.gameMapNotFoundMessage);
            }
        } catch (error) {
            return Promise.reject(
                `Echec de la modification de la visibilite de la carte de jeu : ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    async modifyGameMap(gameMap: UpdateGameMapDto): Promise<void> {
        gameMap = DtoHelper.toDto(UpdateGameMapDto, gameMap);
        await DtoHelper.validateDto(gameMap);

        // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Merge with existing game map to get the full state for business validation
        const existingGameMap = await this.getGameMap(gameMap.id);
        if (!existingGameMap) {
            return GameMapService.rejectError(ErrorType.NotFound, GameMapService.gameMapNotFoundMessage);
        }

        // AI Usage Declaration : Used to create the fullGameMap object with the updated fields.
        const updateEntries = Object.entries(gameMap).filter(([, value]) => typeof value !== 'undefined');
        const fullGameMap = Object.assign({}, existingGameMap, Object.fromEntries(updateEntries));

        const validationErrors = this.gameMapValidationService.validateGameMap(fullGameMap as CreateGameMapDto);
        if (validationErrors) {
            return Promise.reject(validationErrors);
        }

        const existingNameGameMap = await this.getGameMapByName(gameMap.name);
        if (existingNameGameMap && existingNameGameMap.id !== gameMap.id) {
            return GameMapService.rejectError(ErrorType.Conflict, GameMapService.duplicateGameMapNameMessage);
        }

        const filterQuery: FilterQuery<GameMapDocument> = { _id: gameMap.id };
        const updateData: UpdateGameMapDto & { lastModified: Date; isVisible: boolean } = {
            ...gameMap,
            lastModified: new Date(),
            isVisible: false,
        };
        try {
            const res = await this.gameMapModel.updateOne(filterQuery, updateData);
            if (res.matchedCount === 0) {
                return GameMapService.rejectError(ErrorType.NotFound, GameMapService.gameMapNotFoundMessage);
            }
        } catch (error) {
            return Promise.reject(`Echec de la modification de la carte de jeu : ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async setGameMapPreviewImage(gameMapPreview: GameMapPreviewResponseDto): Promise<void> {
        gameMapPreview = DtoHelper.toDto(GameMapPreviewResponseDto, gameMapPreview);
        await DtoHelper.validateDto(gameMapPreview);

        try {
            const res = await this.gameMapModel.updateOne({ _id: gameMapPreview.id }, { previewImage: gameMapPreview.previewImage });
            if (res.matchedCount === 0) {
                return GameMapService.rejectError(ErrorType.NotFound, GameMapService.gameMapNotFoundMessage);
            }
        } catch (error) {
            return Promise.reject(
                `Echec de la definition de l'image de previsualisation : ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    async getGameMapPreviewImage(id: string): Promise<GameMapPreviewResponseDto | null> {
        await GameMapService.validateMongoId(id);

        try {
            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] });
            if (!gameMap) {
                return GameMapService.rejectError(ErrorType.NotFound, GameMapService.gameMapNotFoundMessage);
            }

            if (!gameMap.previewImage) {
                return null;
            }

            return DtoHelper.toDto(GameMapPreviewResponseDto, gameMap);
        } catch (error) {
            return Promise.reject(
                `Echec de la recuperation de l'image de previsualisation : ${error instanceof Error ? error.message : String(error)}`,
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
            return DtoHelper.toDtos(GameMapInfoDto, gameMaps);
        } catch (error) {
            return Promise.reject(
                `Echec de la recuperation des cartes de jeu par filtre : ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }
}
