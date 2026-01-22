import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';

import { GameMap, GameMapDocument } from '@app/model/database/game-map';
import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';

@Injectable()
export class GameMapService {
    constructor(@InjectModel(GameMap.name) public gameMapModel: Model<GameMapDocument>) {}

    async getAllGameMaps(): Promise<GameMap[]> {
        return await this.gameMapModel.find({});
    }

    async getGameMap(id: string): Promise<GameMap> {
        return await this.gameMapModel.findOne({ _id: id });
    }

    async getGameMapByName(name: string): Promise<GameMap> {
        return await this.gameMapModel.findOne({ name });
    }

    async addGameMap(createGameMap: CreateGameMapDto): Promise<string> {
        // TODO: Validate game map before inserting
        const gameMap = new this.gameMapModel(createGameMap);
        gameMap.lastModified = new Date();
        try {
            const existingMap = await this.getGameMapByName(gameMap.name);
            if (existingMap) {
                return Promise.reject('Failed: A game map with this name already exists');
            }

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
        const filterQuery = { _id: gameMap.id };
        gameMap.lastModified = new Date();
        try {
            const res = await this.gameMapModel.updateOne(filterQuery, gameMap);
            if (res.matchedCount === 0) {
                return Promise.reject('Could not find game map');
            }
        } catch (error) {
            return Promise.reject(`Failed to update document: ${error}`);
        }
    }

    async getGameMapsBySize(mapSize: MapSize): Promise<GameMap[]> {
        const filterQuery: FilterQuery<GameMapDocument> = { mapSize };
        return await this.gameMapModel.find(filterQuery);
    }

    async getVisibleGameMaps(): Promise<GameMap[]> {
        const filterQuery: FilterQuery<GameMapDocument> = { visibility: true };
        return await this.gameMapModel.find(filterQuery);
    }

    async getGameMapsByType(gameType: GameType): Promise<GameMap[]> {
        const filterQuery: FilterQuery<GameMapDocument> = { gameType };
        return await this.gameMapModel.find(filterQuery);
    }
}
