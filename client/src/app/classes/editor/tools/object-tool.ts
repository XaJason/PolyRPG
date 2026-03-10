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
    public readonly remainingObjectsCount = this.remainingObjects.asReadonly();

    public constructor(
        protected objectTile: ObjectTile,
        gameMap$: Observable<GameMap>,
        destroyRef: DestroyRef,
    ) {
        super();

        gameMap$.pipe(takeUntilDestroyed(destroyRef)).subscribe((map: GameMap) => this.recalculateRemainingCount(map));
    }

    public attemptPlaceTile(map: GameMap, point: Coordinate): ToolResult {
        if (this.remainingObjectsCount() <= 0) return ToolResult.Impossible;
        if (point.x > map.tiles.length - this.getTileSize() || point.y > map.tiles[0].length - this.getTileSize()) return ToolResult.Impossible;

        this.applyTileToMap(map, point);

        return ToolResult.Ok;
    }

    private applyTileToMap(map: GameMap, point: Coordinate) {
        const tiles = map.tiles;

        if (this.getTileSize() <= 1) {
            const tile = tiles[point.y][point.x];
            tile.object = { type: this.getType() };
            return;
        }

        for (let i = point.x; i < point.x + this.getTileSize(); i++) {
            for (let j = point.y; j < point.y + this.getTileSize(); j++) {
                const tile = tiles[j][i];
                tile.object = { type: this.getType(), origin: { x: i, y: j } };
            }
        }
    }

    private recalculateRemainingCount(map: GameMap): void {
        const placedCount = this.getObjectCount(map);
        this.remainingObjects.set(this.objectTile.maxInstances - placedCount);
    }

    private getObjectCount(map: GameMap): number {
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

    public getTileSize(): number {
        return this.objectTile.tileSize;
    }

    public getType(): MapObjectType {
        return this.objectTile.type;
    }
}
