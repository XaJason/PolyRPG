import { DestroyRef, signal, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EditorTool } from '@app/classes/editor/tools/editor-tool';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile } from '@app/interfaces/core/tiles.interface';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable } from 'rxjs';

export class ObjectTool extends EditorTool {
    private remainingObjects: WritableSignal<number> = signal(0);
    readonly remainingObjectsCount = this.remainingObjects.asReadonly();

    constructor(
        private objectTile: ObjectTile,
        gameMap$: Observable<GameMap>,
        destroyRef: DestroyRef,
    ) {
        super();

        gameMap$.pipe(takeUntilDestroyed(destroyRef)).subscribe((map: GameMap) => this.recalculateRemainingCount(map));
    }

    attemptPlaceTile(map: GameMap, point: Coordinate): ToolResult {
        if (this.remainingObjectsCount() <= 0) return ToolResult.Impossible;
        if (point.x > map.tiles.length - this.getTileSize() || point.y > map.tiles[0].length - this.getTileSize()) return ToolResult.Impossible;
        if (this.isOverlappingExistingObject(map, point)) return ToolResult.Impossible;

        this.applyTileToMap(map, point);

        return ToolResult.Ok;
    }

    private applyTileToMap(map: GameMap, point: Coordinate) {
        const tiles = map.tiles;

        if (this.getTileSize() <= 1) {
            const tile = tiles[point.y][point.x];
            tile.object = { type: this.getType(), cooldown: 0 };
            return;
        }

        for (let i = point.x; i < point.x + this.getTileSize(); i++) {
            for (let j = point.y; j < point.y + this.getTileSize(); j++) {
                const tile = tiles[j][i];
                tile.object = { type: this.getType(), origin: { x: point.x, y: point.y }, cooldown: 0 };
            }
        }
    }

    private isOverlappingExistingObject(map: GameMap, point: Coordinate): boolean {
        const tiles = map.tiles;

        for (let i = point.x; i < point.x + this.getTileSize(); i++) {
            for (let j = point.y; j < point.y + this.getTileSize(); j++) {
                if (tiles[j][i].object) return true;
            }
        }

        return false;
    }

    private recalculateRemainingCount(map: GameMap): void {
        const placedCount = this.getObjectCount(map);
        this.remainingObjects.set(this.objectTile.maxInstances - placedCount);
    }

    private getObjectCount(map: GameMap): number {
        let count = 0;
        for (let i = 0; i < map.tiles.length; i++) {
            for (let j = 0; j < map.tiles[i].length; j++) {
                const tile = map.tiles[i][j];
                if (!tile.object) continue;
                if (tile.object.type !== this.getType()) continue;

                const origin = tile.object.origin;
                if (origin && (origin.x !== j || origin.y !== i)) continue; // Only count the top-left tile of multi-tile objects

                count++;
            }
        }
        return count;
    }

    getTileSize(): number {
        return this.objectTile.tileSize;
    }

    getType(): MapObjectType {
        return this.objectTile.type;
    }
}
