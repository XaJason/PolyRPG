import { TileTypes } from '@app/model/enum/tile-types.enum';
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

    isGameMapNameValid(gameMapName: string): boolean {
        // return true if there is no other game map with the same name
        return gameMapName !== '';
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
        if (tile === TileTypes.DOOR || tile === TileTypes.EMPTY) {
            return false;
        }
        return true;
    }

    // areStartingPointsValid(startingPoints: Coordinate[]): boolean {
    //     return true;
    // }

    isStartingPointValid(): boolean {
        return true;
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
        if (tile === TileTypes.EMPTY) {
            return false;
        }
        return true;
    }

    // Function generated with GitHub Copilot Agent (Claude Opus 4.5)
    findFirstLandTile(gameMap: TileTypes[][]): { row: number; col: number } | null {
        for (let row = 0; row < gameMap.length; row++) {
            for (let col = 0; col < gameMap[row].length; col++) {
                if (this.isLandTile(gameMap[row][col])) {
                    return { row, col };
                }
            }
        }
        return null;
    }

    // Function generated with GitHub Copilot Agent (Claude Opus 4.5)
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
        const queue: { row: number; col: number }[] = [firstLandTile];
        visited[firstLandTile.row][firstLandTile.col] = true;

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
            const currentTile = gameMap[current.row][current.col];

            if (this.isLandTile(currentTile)) {
                reachableLandTileCount++;
            }

            for (const direction of directions) {
                const newRow = current.row + direction.row;
                const newCol = current.col + direction.col;

                if (newRow >= 0 && newRow < gameMap.length && newCol >= 0 && newCol < gameMap[newRow].length) {
                    if (!visited[newRow][newCol] && this.isPassableTile(gameMap[newRow][newCol])) {
                        visited[newRow][newCol] = true;
                        queue.push({ row: newRow, col: newCol });
                    }
                }
            }
        }

        return reachableLandTileCount === landTileCount;
    }
}
