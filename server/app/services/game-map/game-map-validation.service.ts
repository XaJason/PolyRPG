import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { ErrorSchema } from '@app/model/schema/error.schema';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameMapValidationService {
    /**Error messages in French because they're used directly in the frontend */
    static readonly errorDescriptionInvalid = 'La description du jeu doit contenir au moins un caractère non nul.';
    static readonly errorMapNotConnected = 'Toutes les tuiles accessibles devraient être connectées entre elles.';
    static readonly errorInvalidSpawnPointPlacement = 'Chaque point de départ devrait être placé sur une tuile de terrain.';
    private readonly minimalLandTileRatio = 0.5;

    static getRatioError(ratio: number): string {
        return 'Le ratio tuiles de terrain/surface totale de la zone de jeu devrait être supérieur à ' + ratio;
    }

    static getSpawnPointsCountError(count: number): string {
        return 'Les ' + count + ' points de départ devraient être placés.';
    }

    validateGameMap(gameMap: CreateGameMapDto): ErrorSchema | null {
        const messages: string[] = [];

        if (!this.isGameMapDescriptionValid(gameMap.description)) {
            messages.push(GameMapValidationService.errorDescriptionInvalid);
        }

        if (!this.isGameMapSurfaceRatioValid(gameMap.tiles)) {
            messages.push(GameMapValidationService.getRatioError(this.minimalLandTileRatio));
        }

        if (!this.isGameMapConnected(gameMap.tiles)) {
            messages.push(GameMapValidationService.errorMapNotConnected);
        }

        if (!this.isSpawnPointsCountValid(gameMap.startPoints, gameMap.mapSize)) {
            messages.push(GameMapValidationService.getSpawnPointsCountError(MAP_SIZES_INFOS[gameMap.mapSize].maxStartPoints));
        }

        if (!this.areSpawnPointsPlacementValid(gameMap.startPoints, gameMap.tiles)) {
            messages.push(GameMapValidationService.errorInvalidSpawnPointPlacement);
        }
        return messages.length > 0
            ? ({
                  type: ErrorType.VALIDATION,
                  messages,
              } as ErrorSchema)
            : null;
    }
    isGameMapDescriptionValid(gameMapDescription: string): boolean {
        // AI Usage Declaration: Function generated with GitHub Copilot Agent (GPT-4o mini)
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

    // AI Usage Declaration: Function generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    isGameMapConnected(gameMap: TileType[][]): boolean {
        let firstPassableTile: Coordinate | null = null;
        let totalPassableTileCount = 0;

        for (let row = 0; row < gameMap.length; row++) {
            for (let col = 0; col < gameMap[row].length; col++) {
                if (this.isPassableTile(gameMap[row][col])) {
                    if (!firstPassableTile) {
                        firstPassableTile = { x: col, y: row };
                    }
                    totalPassableTileCount++;
                }
            }
        }

        if (!firstPassableTile) {
            return true;
        }

        const visited: boolean[][] = gameMap.map((row) => row.map(() => false));
        const stack: Coordinate[] = [firstPassableTile];
        visited[firstPassableTile.y][firstPassableTile.x] = true;

        let reachablePassableTileCount = 0;
        const directions = [
            { row: -1, col: 0 },
            { row: 1, col: 0 },
            { row: 0, col: -1 },
            { row: 0, col: 1 },
        ];

        while (stack.length > 0) {
            const current = stack.pop() as Coordinate;
            reachablePassableTileCount++;

            for (const direction of directions) {
                const newRow = current.y + direction.row;
                const newCol = current.x + direction.col;

                if (this.isCoordinateInMap(gameMap, { x: newCol, y: newRow })) {
                    if (!visited[newRow][newCol] && this.isPassableTile(gameMap[newRow][newCol])) {
                        visited[newRow][newCol] = true;
                        stack.push({ x: newCol, y: newRow });
                    }
                }
            }
        }

        return reachablePassableTileCount === totalPassableTileCount;
    }
}
