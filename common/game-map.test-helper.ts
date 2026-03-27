import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { GameMap, GameMapCreationCall } from '@common/interface/game-map.interface';
import { Tile } from '@common/interface/tile.interface';

export namespace GameMapTestHelper {
    export const expectedTerrainTilesCount = 5;
    export const mockTile: Tile = { terrainType: MapTerrainType.Ground, object: undefined };
    export const mockTiles = [
        [mockTile, mockTile],
        [mockTile, mockTile],
    ];

    export const mockCreateGameMap: GameMapCreationCall = {
        name: 'Test Map',
        description: 'A test map description',
        mapSize: MapSize.Size10X10,
        gameType: GameType.Classic,
        tiles: mockTiles,
    };

    export const mockGameMap: GameMap = {
        ...mockCreateGameMap,
        id: '6988a560b2a039a486625602',
        isVisible: false,
    };

    export const mockEmptyGameMap: GameMap = {
        id: '',
        name: '',
        description: '',
        mapSize: MapSize.Size10X10,
        gameType: GameType.Classic,
        isVisible: true,
        tiles: mockTiles,
    };
}
