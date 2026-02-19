import { GameType } from './enum/game-type.enum';
import { MapSize } from './enum/map-size.enum';
import { MapTerrainType } from './enum/map-terrain-type.enum';
import { GameMap } from './interface/game-map.interface';
import { Tile } from './interface/tile.interface';

export namespace GameMapTestHelper {
    export const expectedTerrainTilesCount = 4;
    export const mockTile: Tile = { terrainType: MapTerrainType.Ground, object: undefined };
    export const mockTiles = [
        [mockTile, mockTile],
        [mockTile, mockTile],
    ];

    export const mockCreateGameMap = {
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
        previewImage: '',
    };

    export const mockEmptyGameMap: GameMap = {
        id: '',
        name: '',
        description: '',
        mapSize: MapSize.Size10X10,
        gameType: GameType.Classic,
        isVisible: true,
        tiles: mockTiles,
        previewImage: '',
    };
}
