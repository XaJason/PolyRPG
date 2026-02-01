import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';

import { GeneralGateway } from '@app/gateways/general/general.gateway';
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
import { validate } from 'class-validator';

@Injectable()
export class GameMapService {
    constructor(
        @InjectModel(GameMap.name) private readonly gameMapModel: Model<GameMapDocument>,
        private readonly gameMapValidationService: GameMapValidationService,
        private readonly generalGateway: GeneralGateway,
    ) {}

    async getAllGameMaps(): Promise<GameMapInfoDto[]> {
        try {
            return plainToInstance(GameMapInfoDto, await this.gameMapModel.find({}).lean({ virtuals: ['id'] }), {
                excludeExtraneousValues: true,
            });
        } catch (error) {
            return Promise.reject(`Failed to get game maps: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMap(id: string): Promise<GameMapDto | null> {
        try {
            return plainToInstance(GameMapDto, await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] }), {
                excludeExtraneousValues: true,
            });
        } catch (error) {
            return Promise.reject(`Failed to get game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMapByName(name: string): Promise<GameMapDto | null> {
        try {
            return plainToInstance(GameMapDto, await this.gameMapModel.findOne({ name }).lean({ virtuals: ['id'] }), {
                excludeExtraneousValues: true,
            });
        } catch (error) {
            return Promise.reject(`Failed to get game map by name: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getTemplateGameMap(mapSize: MapSize, gameType: GameType): Promise<GameMapTemplateDto> {
        try {
            const mapSizeConstant: MapSizeSetting = MAP_SIZES_INFOS[mapSize];

            if (!mapSizeConstant) return Promise.reject(`Invalid map size: ${mapSize}`);

            const template: GameMapTemplateDto = {
                mapSize,
                gameType,
                tiles: Array.from({ length: mapSizeConstant.size }, () => Array.from({ length: mapSizeConstant.size }, () => DEFAULT_TILE_TYPE)),
            };

            return template;
        } catch (error) {
            return Promise.reject(`Failed to generate template game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async addGameMap(createGameMap: CreateGameMapDto): Promise<string> {
        const dtoErrors = await validate(plainToInstance(CreateGameMapDto, createGameMap));
        if (dtoErrors.length > 0) {
            // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Return the errors
            return Promise.reject({ type: 'validation', errors: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')) });
        }

        const validationErrors = this.gameMapValidationService.validateGameMap(createGameMap);
        if (validationErrors.length > 0) {
            return Promise.reject({ type: 'validation', errors: validationErrors });
        }
        try {
            const existingMap = await this.getGameMapByName(createGameMap.name);
            if (existingMap) {
                return Promise.reject('Failed: A game map with this name already exists');
            }

            const gameMap: GameMap = {
                ...createGameMap,
                isVisible: false,
                lastModified: new Date(),
            };

            const created = await this.gameMapModel.create(gameMap);
            this.generalGateway.emitGameUpdate();
            return created._id.toString();
        } catch (error) {
            return Promise.reject(`Failed to insert game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async deleteGameMap(id: string): Promise<void> {
        try {
            const res = await this.gameMapModel.deleteOne({
                _id: id,
            });
            this.generalGateway.emitGameUpdate();
            if (res.deletedCount === 0) {
                return Promise.reject('Could not find game map');
            }
        } catch (error) {
            return Promise.reject(`Failed to delete game map: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async setGameMapVisibility(id: string, isVisible: boolean): Promise<void> {
        try {
            const res = await this.gameMapModel.updateOne({ _id: id }, { isVisible });
            this.generalGateway.emitGameUpdate();
            if (res.matchedCount === 0) {
                return Promise.reject('Could not find game map');
            }
        } catch (error) {
            return Promise.reject(`Failed to change game map visibility: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async modifyGameMap(gameMap: UpdateGameMapDto): Promise<void> {
        const dtoErrors = await validate(plainToInstance(UpdateGameMapDto, gameMap));
        if (dtoErrors.length > 0) {
            // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Return the errors
            return Promise.reject({ type: 'validation', errors: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')) });
        }

        // AI Usage Declaration (Claude Opus 4.5 (Thinking)): Merge with existing game map to get the full state for business validation
        const existingGameMap = await this.getGameMap(gameMap.id);
        if (!existingGameMap) {
            return Promise.reject('Could not find game map');
        }
        const fullGameMap = { ...existingGameMap, ...gameMap };

        const validationErrors = this.gameMapValidationService.validateGameMap(fullGameMap as CreateGameMapDto);
        if (validationErrors.length > 0) {
            return Promise.reject({ type: 'validation', errors: validationErrors });
        }

        const filterQuery = { _id: gameMap.id };
        const updateData = { ...gameMap, lastModified: new Date() };
        try {
            const res = await this.gameMapModel.updateOne(filterQuery, updateData);
            if (res.matchedCount === 0) {
                return Promise.reject('Could not find game map');
            }
            this.generalGateway.emitGameUpdate();
        } catch (error) {
            return Promise.reject(`Failed to update document: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async setGameMapPreviewImage(gameMapPreview: GameMapPreviewResponseDto): Promise<void> {
        try {
            const errors = await validate(plainToInstance(GameMapPreviewResponseDto, gameMapPreview));
            if (errors.length > 0) {
                return Promise.reject(`Preview image data is invalid : ${errors}`);
            }

            const res = await this.gameMapModel.updateOne({ _id: gameMapPreview.id }, { previewImage: gameMapPreview.previewImage });
            if (res.matchedCount === 0) {
                return Promise.reject('Could not find game map');
            }
        } catch (error) {
            return Promise.reject(`Failed to set preview image: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    async getGameMapPreviewImage(id: string): Promise<GameMapPreviewResponseDto> {
        try {
            const gameMap = await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] });
            if (!gameMap) {
                return Promise.reject('Could not find game map');
            }
            if (!gameMap.previewImage) {
                return Promise.reject('Game map does not have a preview image');
            }
            return plainToInstance(GameMapPreviewResponseDto, gameMap);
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
