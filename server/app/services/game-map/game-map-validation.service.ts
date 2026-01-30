import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { MAP_SIZES_INFOS } from '@common/constants';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameMapValidationService {
    static readonly errorDescriptionInvalid = 'La description du jeu doit contenir au moins un caractère non nul.';
    static readonly errorMapNotConnected = 'Toutes les tuiles accessibles devraient être connectées entre elles.';
    static readonly errorSpawnPointNotOnTerrain = 'Chaque point de départ devrait être placé sur une tuile de terrain.';
    private readonly minimalLandTileRatio = 0.5;

    static getRatioError(ratio: number): string {
        return 'Le ratio tuiles de terrain/surface totale de la zone de jeu devrait être supérieur à ' + ratio;
    }

    static getSpawnPointsCountError(count: number): string {
        return 'Les ' + count + ' points de départ devraient être placés.';
    }

    /**Error messages in French because they're used directly in the frontend */
    validateGameMap(gameMap: CreateGameMapDto): string[] {
        const errors: string[] = [];

        if (!this.isGameMapDescriptionValid(gameMap.description)) {
            errors.push(GameMapValidationService.errorDescriptionInvalid);
        }

        if (!this.isGameMapSurfaceRatioValid(gameMap.tiles)) {
            errors.push(GameMapValidationService.getRatioError(this.minimalLandTileRatio));
        }

        if (!this.isGameMapConnected(gameMap.tiles)) {
            errors.push(GameMapValidationService.errorMapNotConnected);
        }

        if (!this.isSpawnPointsCountValid(gameMap.startPoints, gameMap.mapSize)) {
            errors.push(GameMapValidationService.getSpawnPointsCountError(MAP_SIZES_INFOS[gameMap.mapSize].maxStartPoints));
        }

        if (!this.areSpawnPointsPlacementValid(gameMap.startPoints, gameMap.tiles)) {
            errors.push(GameMapValidationService.errorSpawnPointNotOnTerrain);
        }
        return errors;
    }
    isGameMapDescriptionValid(gameMapDescription: string): boolean {
        // AI Declaration: Function generated with GitHub Copilot Agent (GPT-4o mini)
        return /\S/.test(gameMapDescription);
    }

    isGameMapSurfaceRatioValid(gameMap: TileType[][]): boolean {
        let totalTileCount = 0;
        let landTileCount = 0;
        for (const row of gameMap) {
            for (const tile of row) {
                ++totalTileCount;
                if (this.isLandTile(tile)) {
                    ++landTileCount;
                }
            }
        }
        return landTileCount / totalTileCount > this.minimalLandTileRatio;
    }

    isLandTile(tile: TileType): boolean {
        return tile === TileType.GROUND || tile === TileType.ICE || tile === TileType.WATER;
    }

    isSpawnPointsCountValid(spawnPoints: Coordinate[], mapSize: MapSize): boolean {
        const spawnPointsCount = MAP_SIZES_INFOS[mapSize].maxStartPoints;

        const uniqueSpawnPointKeys = new Set<string>();

        for (const spawnPoint of spawnPoints) {
            uniqueSpawnPointKeys.add(`${spawnPoint.x},${spawnPoint.y}`);
        }

        return uniqueSpawnPointKeys.size === spawnPointsCount && spawnPoints.length === spawnPointsCount;
    }

    areSpawnPointsPlacementValid(spawnPoints: Coordinate[], gameMap: TileType[][]): boolean {
        for (const spawnPoint of spawnPoints) {
            const isSpawnPointInMap = this.isCoordinateInMap(gameMap, spawnPoint);
            if (!isSpawnPointInMap) {
                return false;
            }
            const spawnPointTileType = gameMap[spawnPoint.y][spawnPoint.x];
            if (!this.isLandTile(spawnPointTileType)) {
                return false;
            }
        }
        return true;
    }

    isCoordinateInMap(gameMap: TileType[][], coordinate: Coordinate): boolean {
        const { x, y } = coordinate;
        return Number.isInteger(x) && Number.isInteger(y) && y >= 0 && y < gameMap.length && x >= 0 && x < gameMap[y].length;
    }

    isPassableTile(tile: TileType): boolean {
        return tile !== TileType.WALL;
    }

    // AI Declaration: Function generated with GitHub Copilot Agent (Claude Opus 4.5), adapted to our needs
    isGameMapConnected(gameMap: TileType[][]): boolean {
        let firstLandTile: Coordinate | null = null;
        let totalLandTileCount = 0;

        for (let row = 0; row < gameMap.length; row++) {
            for (let col = 0; col < gameMap[row].length; col++) {
                if (this.isLandTile(gameMap[row][col])) {
                    if (!firstLandTile) {
                        firstLandTile = { x: col, y: row };
                    }
                    totalLandTileCount++;
                }
            }
        }

        if (!firstLandTile) {
            return true;
        }

        const visited: boolean[][] = gameMap.map((row) => row.map(() => false));
        const queue: Coordinate[] = [firstLandTile];
        visited[firstLandTile.y][firstLandTile.x] = true;

        let reachableLandTileCount = 0;
        const directions = [
            { row: -1, col: 0 },
            { row: 1, col: 0 },
            { row: 0, col: -1 },
            { row: 0, col: 1 },
        ];

        while (queue.length > 0) {
            const current = queue.shift() as Coordinate;
            const currentTile = gameMap[current.y][current.x];

            if (this.isLandTile(currentTile)) {
                reachableLandTileCount++;
            }

            for (const direction of directions) {
                const newRow = current.y + direction.row;
                const newCol = current.x + direction.col;

                if (this.isCoordinateInMap(gameMap, { x: newCol, y: newRow })) {
                    if (!visited[newRow][newCol] && this.isPassableTile(gameMap[newRow][newCol])) {
                        visited[newRow][newCol] = true;
                        queue.push({ x: newCol, y: newRow });
                    }
                }
            }
        }

        return reachableLandTileCount === totalLandTileCount;
    }
}
