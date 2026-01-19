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
}
