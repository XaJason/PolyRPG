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
import { SettingsService } from '@app/services/settings/settings.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';

import { TileType } from '@common/enum/tile-type.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/settings.interface';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

@Injectable()
export class GameMapService {
    constructor(
        @InjectModel(GameMap.name) public gameMapModel: Model<GameMapDocument>,
        private readonly settingsService: SettingsService,
        private readonly gameMapValidationService: GameMapValidationService,
    ) {}

    async getAllGameMaps(): Promise<GameMapInfoDto[]> {
        try {
            return plainToInstance(GameMapInfoDto, await this.gameMapModel.find({}).lean({ virtuals: ['id'] }), {
                excludeExtraneousValues: true,
            });
        } catch (error) {
            return Promise.reject(`Failed to get game maps: ${error}`);
        }
    }

    async getGameMap(id: string): Promise<GameMapDto> {
        try {
            return plainToInstance(GameMapDto, await this.gameMapModel.findOne({ _id: id }).lean({ virtuals: ['id'] }), {
                excludeExtraneousValues: true,
            });
        } catch (error) {
            return Promise.reject(`Failed to get game map: ${error}`);
        }
    }

    async getGameMapByName(name: string): Promise<GameMapDto> {
        try {
            return plainToInstance(GameMapDto, await this.gameMapModel.findOne({ name }).lean({ virtuals: ['id'] }), {
                excludeExtraneousValues: true,
            });
        } catch (error) {
            return Promise.reject(`Failed to get game map by name: ${error}`);
        }
    }

    async getTemplateGameMap(mapSize: MapSize, gameType: GameType): Promise<GameMapTemplateDto> {
        try {
            const settings = this.settingsService.getSettings();

            if (!settings) return Promise.reject('Settings not found');

            const defaultTileType: TileType = settings.defaultTileType;
            const mapSizeSettings: MapSizeSetting = settings.mapSize[mapSize];

            if (!mapSizeSettings) return Promise.reject(`Invalid map size: ${mapSize}`);

            if (defaultTileType === undefined) return Promise.reject('Default tile type is not defined in settings');

            const template: GameMapTemplateDto = {
                mapSize,
                gameType,
                tiles: Array.from({ length: mapSizeSettings.size }, () => Array.from({ length: mapSizeSettings.size }, () => defaultTileType)),
            };

            return template;
        } catch (error) {
            return Promise.reject(`Failed to generate template game map: ${error}`);
        }
    }

    async addGameMap(createGameMap: CreateGameMapDto): Promise<string> {
        const errors = this.gameMapValidationService.validateGameMap(createGameMap);
        if (errors.length > 0) {
            return Promise.reject({ type: 'validation', errors });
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
            return created._id.toString();
        } catch (error) {
            return Promise.reject(`Failed to insert game map: ${error}`);
        }
    }

    async deleteGameMap(id: string): Promise<void> {
        try {
            const res = await this.gameMapModel.deleteOne({
                _id: id,
            });
            if (res.deletedCount === 0) {
                return Promise.reject('Could not find game map');
            }
        } catch (error) {
            return Promise.reject(`Failed to delete game map: ${error}`);
        }
    }

    async modifyGameMap(gameMap: UpdateGameMapDto): Promise<void> {
        // TODO: Validate game map before updating
        const errors = await validate(plainToInstance(UpdateGameMapDto, gameMap));
        if (errors.length > 0) {
            return Promise.reject(`Update data is invalid : ${errors}`);
        }
        const filterQuery = { _id: gameMap.id };
        const updateData = { ...gameMap, lastModified: new Date() };
        try {
            const res = await this.gameMapModel.updateOne(filterQuery, updateData);
            if (res.matchedCount === 0) {
                return Promise.reject('Could not find game map');
            }
        } catch (error) {
            return Promise.reject(`Failed to update document: ${error}`);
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
            return Promise.reject(`Failed to set preview image: ${error}`);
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
            return Promise.reject(`Failed to get preview image: ${error}`);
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
            return Promise.reject(`Failed to get game maps by filter: ${error}`);
        }
    }
}
