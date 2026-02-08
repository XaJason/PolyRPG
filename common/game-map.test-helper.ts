import { GameType } from './enum/game-type.enum';
import { MapSize } from './enum/map-size.enum';
import { MapTerrainType } from './enum/map-terrain-type.enum';
import { GameMap } from './interface/game-map.interface';
import { Tile } from './interface/tile.interface';

export class GameMapTestHelper {
    static readonly expectedTerrainTilesCount = 4;
    static readonly mockTile: Tile = { terrainType: MapTerrainType.Ground, object: undefined };
    static readonly mockTiles = [[GameMapTestHelper.mockTile, GameMapTestHelper.mockTile], [GameMapTestHelper.mockTile, GameMapTestHelper.mockTile]];

    static readonly mockCreateGameMap = {
        name: 'Test Map',
        description: 'A test map description',
        mapSize: MapSize.Size10X10,
        gameType: GameType.Classic,
        tiles: GameMapTestHelper.mockTiles,
    }

    static readonly mockGameMap: GameMap = {
        ...GameMapTestHelper.mockCreateGameMap,
        id: '6988a560b2a039a486625602',
        isVisible: false,
        previewImage: '',
    };

    static readonly mockEmptyGameMap: GameMap = {
        id: '',
        name: '',
        description: '',
        mapSize: MapSize.Size10X10,
        gameType: GameType.Classic,
        isVisible: true,
        tiles: GameMapTestHelper.mockTiles,
        previewImage: '',
    };
}
