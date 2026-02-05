import { signal, WritableSignal } from '@angular/core';
import { EditorTool } from '@app/classes/editor/tools/editor-tool';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile } from '@app/interfaces/core/tiles';
import { MapTileObjectType } from '@common/enum/map-object-type.enums';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable, Subscription } from 'rxjs';

export abstract class ObjectTool extends EditorTool {
    private remainingObjects: WritableSignal<number> = signal(0);
    readonly remainingObjectsCount = this.remainingObjects.asReadonly();

    private gameMapSubscription: Subscription;

    constructor(
        protected objectTile: ObjectTile,
        gameMap$: Observable<GameMap>,
    ) {
        super(objectTile);

        this.gameMapSubscription = gameMap$.subscribe((map: GameMap) => this.recalculateRemainingCount(map));
    }

    destroy(): void {
        this.gameMapSubscription.unsubscribe();
    }

    placeTile(map: GameMap, point: Coordinate): ToolResult {
        if (this.remainingObjectsCount() <= 0) return ToolResult.IMPOSSIBLE;
        if (point.x > map.tiles.length - this.getTileSize() || point.y > map.tiles[0].length - this.getTileSize()) return ToolResult.IMPOSSIBLE;

        this.setObjectCoordinates(map, point);
        return ToolResult.OK;
    }

    removeTile(map: GameMap, point: Coordinate): ToolResult {
        if (!this.containsObjectWithin(map, point, point)) return ToolResult.UNCHANGED;

        this.removeObjectCoordinates(map, point);
        return ToolResult.OK;
    }

    protected abstract setObjectCoordinates(map: GameMap, point: Coordinate): GameMap;
    protected abstract removeObjectCoordinates(map: GameMap, point: Coordinate): GameMap;

    containsObjectWithin(map: GameMap, startPoint: Coordinate, endPoint: Coordinate): boolean {
        for (let i = startPoint.x - this.getTileSize() + 1; i <= endPoint.x; i++) {
            for (let j = startPoint.y - this.getTileSize() + 1; j <= endPoint.y; j++) {
                const object = map.tiles[j][i].object;

                if (!object) continue;
                if (object.type !== this.getType()) continue;

                return true;
            }
        }

        return false;
    }

    getObjectCount(map: GameMap): number {
        let count = 0;
        map.tiles.forEach((row) => {
            row.forEach((tile) => {
                if (!tile.object) return;
                if (tile.object.type !== this.getType()) return;
                if (tile.object.origin) return; // Only count the origin tile of multi-tile objects

                count++;
            });
        });
        return count;
    }

    private recalculateRemainingCount(map: GameMap): void {
        const placedCount = this.getObjectCount(map);
        this.remainingObjects.set(this.objectTile.maxInstances - placedCount);
    }

    getTileSize(): number {
        return this.objectTile.tileSize;
    }

    getType(): MapTileObjectType {
        return this.objectTile.type;
    }
}

export class StartingPointTool extends ObjectTool {
    protected setObjectCoordinates(map: GameMap, point: Coordinate): GameMap {
        map.tiles[point.y][point.x].object = { type: this.getType() };
        return map;
    }

    protected removeObjectCoordinates(map: GameMap, point: Coordinate): GameMap {
        map.tiles[point.y][point.x].object = undefined;
        return map;
    }
}
