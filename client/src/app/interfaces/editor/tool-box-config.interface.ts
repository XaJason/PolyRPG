import { Observable } from 'rxjs';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { DestroyRef } from '@angular/core';

export interface ToolBoxConfig {
    terrainTiles: TerrainTile[];
    objectTiles: ObjectTile[];
    gameMap$: Observable<GameMap>;
    destroyRef: DestroyRef;
}
