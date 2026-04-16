import { EditorTool } from '@app/classes/editor/tools/editor-tool';
import { TerrainTile } from '@app/interfaces/core/tiles.interface';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';

export abstract class TerrainTool extends EditorTool {
    constructor(protected terrainTile: TerrainTile) {
        super();
    }

    protected placeTile(map: GameMap, point: Coordinate) {
        map.tiles[point.y][point.x].terrainType = this.terrainTile.type;
    }

    protected placeAlternativeTile(map: GameMap, point: Coordinate) {
        if (!this.terrainTile.alternateType) return;

        map.tiles[point.y][point.x].terrainType = this.terrainTile.alternateType;
    }

    getType(): MapTerrainType {
        return this.terrainTile.type;
    }
}
