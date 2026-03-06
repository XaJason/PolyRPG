import { CARDINAL_DIRECTIONS, MIN_GAME_MAP_LAND_TILE_RATIO } from '@app/constants/validation.constants';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { ExtendedMapObject } from '@app/model/schema/game-map/extended-map-object.interface';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Tile } from '@common/interface/tile.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameMapValidationService {
    /**Error messages in French because they're used directly in the frontend */
    static readonly errorDescriptionInvalid = 'La description du jeu doit contenir au moins un caractère non nul.';
    static readonly errorMapNotConnected = 'Toutes les tuiles de terrain devraient être connectées entre elles.';
    static readonly errorInvalidStartPointPlacement = 'Chaque point de départ devrait être placé sur une tuile de terrain.';

    static getRatioError(ratio: number): string {
        return 'Le ratio tuiles de terrain/surface totale de la zone de jeu devrait être supérieur à ' + ratio;
    }

    static getStartPointsCountError(count: number): string {
        return 'Les ' + count + ' points de départ devraient être placés.';
    }

    static getGameMapSizeError(expectedSize: number): string {
        return 'La taille de la carte devrait être de ' + expectedSize + 'x' + expectedSize + '.';
    }

    validateGameMap(gameMap: CreateGameMapDto): ErrorSchema | null {
        const messages: string[] = [];
        const mapTileObjects = this.parseGameMapObjects(gameMap.tiles);

        if (!this.isGameMapDescriptionValid(gameMap.description)) {
            messages.push(GameMapValidationService.errorDescriptionInvalid);
        }

        if (!this.isGameMapSizeValid(gameMap.mapSize, gameMap.tiles)) {
            messages.push(GameMapValidationService.getGameMapSizeError(MAP_SIZES_INFOS[gameMap.mapSize].size));
        }

        if (!this.isGameMapSurfaceRatioValid(gameMap.tiles)) {
            messages.push(GameMapValidationService.getRatioError(MIN_GAME_MAP_LAND_TILE_RATIO));
        }

        if (!this.isGameMapConnected(gameMap.tiles)) {
            messages.push(GameMapValidationService.errorMapNotConnected);
        }

        if (!this.isStartPointsCountValid(mapTileObjects, gameMap.mapSize)) {
            messages.push(GameMapValidationService.getStartPointsCountError(MAP_SIZES_INFOS[gameMap.mapSize].maxStartPoints));
        }

        if (!this.areStartPointsPlacementValid(mapTileObjects, gameMap.tiles)) {
            messages.push(GameMapValidationService.errorInvalidStartPointPlacement);
        }
        return messages.length > 0
            ? ({
                  type: ErrorType.Validation,
                  messages,
              } as ErrorSchema)
            : null;
    }

    parseGameMapObjects(gameMap: Tile[][]): ExtendedMapObject[] {
        const mapObjects: ExtendedMapObject[] = [];

        gameMap.forEach((row, y) => {
            row.forEach((tile, x) => {
                if (!tile.object) return;

                mapObjects.push({
                    ...tile.object,
                    coordinate: { x, y },
                });
            });
        });

        return mapObjects;
    }

    isGameMapDescriptionValid(gameMapDescription: string): boolean {
        // AI Usage Declaration: Function generated with GitHub Copilot Agent (GPT-4o mini)
        return /\S/.test(gameMapDescription);
    }

    isGameMapSizeValid(mapSize: MapSize, gameMap: Tile[][]): boolean {
        const expectedSize = MAP_SIZES_INFOS[mapSize].size;
        return gameMap.length === expectedSize && gameMap.every((row) => row.length === expectedSize);
    }

    isGameMapSurfaceRatioValid(gameMap: Tile[][]): boolean {
        let totalTileCount = 0;
        let landTileCount = 0;
        for (const row of gameMap) {
            for (const tile of row) {
                ++totalTileCount;
                if (this.isLandTile(tile.terrainType)) {
                    ++landTileCount;
                }
            }
        }
        return landTileCount / totalTileCount > MIN_GAME_MAP_LAND_TILE_RATIO;
    }

    isLandTile(tile: MapTerrainType): boolean {
        return tile === MapTerrainType.Ground || tile === MapTerrainType.Ice || tile === MapTerrainType.Water;
    }

    isStartPointsCountValid(mapTileObjects: ExtendedMapObject[], mapSize: MapSize): boolean {
        const startPointsCount = MAP_SIZES_INFOS[mapSize].maxStartPoints;

        const uniqueStartPointKeys = new Set<string>();

        mapTileObjects.forEach((object) => {
            if (object.type !== MapObjectType.StartPoint) return;
            uniqueStartPointKeys.add(`${object.coordinate.x},${object.coordinate.y}`);
        });

        return uniqueStartPointKeys.size === startPointsCount;
    }

    areStartPointsPlacementValid(mapTileObjects: ExtendedMapObject[], gameMap: Tile[][]): boolean {
        for (const object of mapTileObjects) {
            if (object.type !== MapObjectType.StartPoint) continue;

            const startPointMapTerrainType = gameMap[object.coordinate.y][object.coordinate.x];
            if (!this.isLandTile(startPointMapTerrainType.terrainType)) {
                return false;
            }
        }
        return true;
    }

    isCoordinateInMap(gameMap: Tile[][], coordinate: Coordinate): boolean {
        const { x, y } = coordinate;
        const isIntegerCoordinate = Number.isInteger(x) && Number.isInteger(y);
        if (!isIntegerCoordinate) return false;

        const isRowInBounds = y >= 0 && y < gameMap.length;
        if (!isRowInBounds) return false;

        const isColumnInBounds = x >= 0 && x < gameMap[y].length;
        return isColumnInBounds;
    }

    isPassableTile(tile: MapTerrainType): boolean {
        return tile !== MapTerrainType.Wall;
    }

    // AI Usage Declaration: Function generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    isGameMapConnected(gameMap: Tile[][]): boolean {
        const [firstPassableTile, totalPassableTileCount] = this.getPassableTilesInfo(gameMap);

        if (!firstPassableTile) {
            return true;
        }

        const visited: boolean[][] = gameMap.map((row) => row.map(() => false));
        const reachablePassableTileCount = this.getReachablePassableTileCount(gameMap, firstPassableTile, visited);

        return reachablePassableTileCount === totalPassableTileCount;
    }

    // AI Usage Declaration: Function generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    private getPassableTilesInfo(gameMap: Tile[][]): [Coordinate | null, number] {
        let firstPassableTile: Coordinate | null = null;
        let totalPassableTileCount = 0;

        for (let row = 0; row < gameMap.length; row++) {
            for (let col = 0; col < gameMap[row].length; col++) {
                if (this.isPassableTile(gameMap[row][col].terrainType)) {
                    if (!firstPassableTile) {
                        firstPassableTile = { x: col, y: row };
                    }
                    totalPassableTileCount++;
                }
            }
        }

        return [firstPassableTile, totalPassableTileCount];
    }

    // AI Usage Declaration: Function generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    private getReachablePassableTileCount(gameMap: Tile[][], startingCoordinate: Coordinate, visited: boolean[][]): number {
        const stack: Coordinate[] = [startingCoordinate];
        visited[startingCoordinate.y][startingCoordinate.x] = true;

        let reachablePassableTileCount = 0;

        while (stack.length > 0) {
            const current = stack.pop() as Coordinate;
            reachablePassableTileCount++;

            for (const direction of CARDINAL_DIRECTIONS) {
                const newRow = current.y + direction.row;
                const newCol = current.x + direction.col;

                if (this.isCoordinateInMap(gameMap, { x: newCol, y: newRow })) {
                    if (!visited[newRow][newCol] && this.isPassableTile(gameMap[newRow][newCol].terrainType)) {
                        visited[newRow][newCol] = true;
                        stack.push({ x: newCol, y: newRow });
                    }
                }
            }
        }

        return reachablePassableTileCount;
    }
}
