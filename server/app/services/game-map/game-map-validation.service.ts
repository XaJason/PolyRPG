import { MAP_SIZE_REQUIREMENTS, MapSize } from '@app/model/enum/map-size.enum';
import { TileTypes } from '@app/model/enum/tile-types.enum';
import { Coordinate } from '@app/model/type/coordinate.type';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameMapValidationService {
    isGameMapValid(): boolean {
        return true;
    }

    isGameMapDescriptionValid(gameMapDescription: string): boolean {
        // Generated with GitHub Copilot Agent (GPT-4o mini)
        return /\S/.test(gameMapDescription);
    }

    // TODO: fetch total tile count directly instead of counting and use getLandTileCount
    isGameMapSurfaceRatioValid(gameMap: TileTypes[][]): boolean {
        const minimalLandTileRatio = 0.5;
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
        return landTileCount / totalTileCount > minimalLandTileRatio;
    }

    isLandTile(tile: TileTypes): boolean {
        return tile === TileTypes.GROUND || tile === TileTypes.ICE || tile === TileTypes.WATER;
    }

    // TODO: clarify what all the starting points must be placed means in this case since number of players can vary for 15x15 and 20x20 maps
    checkStartingPointsCount(startingPoints: Coordinate[], mapSize: MapSize): boolean {
        const startingPointsCount = MAP_SIZE_REQUIREMENTS[mapSize];

        const uniqueStartingPointKeys = new Set<string>();

        for (const startingPoint of startingPoints) {
            const key = `${startingPoint.x},${startingPoint.y}`;
            uniqueStartingPointKeys.add(key);
        }

        return uniqueStartingPointKeys.size === startingPointsCount;
    }

    areStartingPointsOnTerrain(startingPoints: Coordinate[], gameMap: TileTypes[][]): boolean {
        for (const startingPoint of startingPoints) {
            const isStartingPointInMap = this.isCoordinateInMap(gameMap, startingPoint.y, startingPoint.x);
            if (!isStartingPointInMap) {
                return false;
                // TODO: throw error to be caught by front-end to see with Adrien
            }
            const startingPointTileType = gameMap[startingPoint.y][startingPoint.x];
            if (!this.isLandTile(startingPointTileType)) {
                return false;
                // TODO: throw error to be caught by front-end to see with Adrien
            }
        }
        return true;
    }

    isCoordinateInMap(gameMap: TileTypes[][], row: number, col: number): boolean {
        return row >= 0 && row < gameMap.length && col >= 0 && col < gameMap[row].length;
    }

    areStartingPointsValid(startingPoints: Coordinate[], gameMap: TileTypes[][], mapSize: MapSize): boolean {
        return this.checkStartingPointsCount(startingPoints, mapSize) && this.areStartingPointsOnTerrain(startingPoints, gameMap);
    }

    getLandTileCount(gameMap: TileTypes[][]): number {
        let landTileCount = 0;
        for (const row of gameMap) {
            for (const tile of row) {
                if (this.isLandTile(tile)) {
                    ++landTileCount;
                }
            }
        }
        return landTileCount;
    }

    isPassableTile(tile: TileTypes): boolean {
        return tile !== TileTypes.EMPTY && tile !== TileTypes.WALL;
    }

    // Function generated with GitHub Copilot Agent (Claude Opus 4.5)
    findFirstLandTile(gameMap: TileTypes[][]): Coordinate | null {
        for (let row = 0; row < gameMap.length; row++) {
            for (let col = 0; col < gameMap[row].length; col++) {
                if (this.isLandTile(gameMap[row][col])) {
                    return { x: col, y: row };
                }
            }
        }
        return { x: -1, y: -1 };
    }

    // Function generated with GitHub Copilot Agent (Claude Opus 4.5), adapted to our needs
    isGameMapConnected(gameMap: TileTypes[][]): boolean {
        const landTileCount = this.getLandTileCount(gameMap);

        if (landTileCount === 0) {
            return true;
        }

        const firstLandTile = this.findFirstLandTile(gameMap);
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
            const current = queue.shift();
            if (!current) break;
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

        return reachableLandTileCount === landTileCount;
    }
}
