import { signal, WritableSignal } from '@angular/core';
import { ObjectToolType } from '@app/enums/editor/tools/object-tool-type';
import { ObjectTile } from '@app/interfaces/core/tiles';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable, Subscription } from 'rxjs';
import { EditorTool, ToolResult } from './tool';

export abstract class ObjectTool extends EditorTool {
    private remainingObjects: WritableSignal<number> = signal(0);
    readonly remainingObjectsCount = this.remainingObjects.asReadonly();

    private gameMapSubscription: Subscription;

    // TODO: REPLACE WITH PROPER GameMap TYPE!!
    protected readonly undefinedCoordinates: Coordinate[] = [{ x: -1, y: -1 }];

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

        const objects = this.getObjectCoordinates(map);
        objects.push(point);

        this.setObjectCoordinates(map, objects);
        return ToolResult.OK;
    }

    removeTile(map: GameMap, point: Coordinate): ToolResult {
        const overlappingIndex = this.findObjectWithin(map, point, point);

        if (overlappingIndex === -1) {
            return ToolResult.UNCHANGED;
        } else {
            const clearedObjects = this.getObjectCoordinates(map);
            clearedObjects.splice(overlappingIndex, 1);

            this.setObjectCoordinates(map, clearedObjects);
            return ToolResult.OK;
        }
    }

    getTileSize(): number {
        return this.objectTile.tileSize;
    }

    getType(): ObjectToolType {
        return this.objectTile.type;
    }

    protected abstract getObjectCoordinates(map: GameMap): Coordinate[];
    protected abstract setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap;

    containsObjectWithin(map: GameMap, startPoint: Coordinate, endPoint: Coordinate): boolean {
        return this.findObjectWithin(map, startPoint, endPoint) !== -1;
    }

    private findObjectWithin(map: GameMap, startPoint: Coordinate, endPoint: Coordinate): number {
        for (let i = startPoint.x - this.getTileSize() + 1; i <= endPoint.x; i++) {
            for (let j = startPoint.y - this.getTileSize() + 1; j <= endPoint.y; j++) {
                const index = this.getIndexOf(map, { x: i, y: j });
                if (index !== -1) return index;
            }
        }

        return -1;
    }

    protected getIndexOf(map: GameMap, point: Coordinate): number {
        return this.getObjectCoordinates(map).findIndex((coord) => coord.x === point.x && coord.y === point.y);
    }

    private recalculateRemainingCount(map: GameMap): void {
        const placedCount = this.getObjectCoordinates(map).length;
        this.remainingObjects.set(this.objectTile.maxInstances - placedCount);
    }
}

export class StartingPointTool extends ObjectTool {
    protected getObjectCoordinates(map: GameMap): Coordinate[] {
        return map.startPoints;
    }

    protected setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap {
        map.startPoints = objects;
        return map;
    }
}

export class FlagTool extends ObjectTool {
    protected getObjectCoordinates(map: GameMap): Coordinate[] {
        if (map.flags) return map.flags;
        else return this.undefinedCoordinates;
    }

    protected setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap {
        map.flags = objects;
        return map;
    }
}
