import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { MAP_SIZES_INFOS } from '@common/constants';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameMapValidationService {
    static readonly errorDescriptionInvalid = "La description du jeu n'est pas valide.";
    static readonly errorMapNotConnected = 'Toutes les tuiles de terrain devraient être accessibles.';
    static readonly errorStartPointNotOnTerrain = 'Chaque point de départ devrait être placé sur une tuile de terrain.';
    private readonly minimalLandTileRatio = 0.5;

    static getRatioError(ratio: number): string {
        return 'Le ratio tuiles de terrain/surface totale de la zone de jeu devrait être supérieur à ' + ratio;
    }

    static getStartPointsCountError(count: number): string {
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

        if (!this.checkStartingPointsCount(gameMap.startPoints, gameMap.mapSize)) {
            errors.push(GameMapValidationService.getStartPointsCountError(MAP_SIZES_INFOS[gameMap.mapSize].maxStartPoints));
        }

        if (!this.areStartingPointsOnTerrain(gameMap.startPoints, gameMap.tiles)) {
            errors.push(GameMapValidationService.errorStartPointNotOnTerrain);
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

    checkStartingPointsCount(startingPoints: Coordinate[], mapSize: MapSize): boolean {
        const startingPointsCount = MAP_SIZES_INFOS[mapSize].maxStartPoints;

        const uniqueStartingPointKeys = new Set<string>();

        for (const startingPoint of startingPoints) {
            uniqueStartingPointKeys.add(`${startingPoint.x},${startingPoint.y}`);
        }

        return uniqueStartingPointKeys.size === startingPointsCount;
    }

    areStartingPointsOnTerrain(startingPoints: Coordinate[], gameMap: TileType[][]): boolean {
        for (const startingPoint of startingPoints) {
            const isStartingPointInMap = this.isCoordinateInMap(gameMap, startingPoint.y, startingPoint.x);
            if (!isStartingPointInMap) {
                return false;
            }
            const startingPointTileType = gameMap[startingPoint.y][startingPoint.x];
            if (!this.isLandTile(startingPointTileType)) {
                return false;
            }
        }
        return true;
    }

    isCoordinateInMap(gameMap: TileType[][], row: number, col: number): boolean {
        return row >= 0 && row < gameMap.length && col >= 0 && col < gameMap[row].length;
    }

    isPassableTile(tile: TileType): boolean {
        return tile !== TileType.EMPTY && tile !== TileType.WALL;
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

                if (this.isCoordinateInMap(gameMap, newRow, newCol)) {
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
