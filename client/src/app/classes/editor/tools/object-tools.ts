import { Signal, signal, WritableSignal } from '@angular/core';
import { ObjectTile } from '@app/interfaces/core/tiles';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable, Subscription } from 'rxjs';
import { EditorTool, ToolResult } from './tool';

export abstract class ObjectTool extends EditorTool {
    protected remainingObjectsCount: number = 0;
    private remainingObjectsCountSignal: WritableSignal<number> = signal(0);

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

    placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        if (this.remainingObjectsCount <= 0) return [map, ToolResult.IMPOSSIBLE];
        if (point.x > map.tiles.length - this.getTileSize() || point.y > map.tiles[0].length - this.getTileSize())
            return [map, ToolResult.IMPOSSIBLE];

        const objects = this.getObjectCoordinates(map);
        objects.push(point);

        return [this.setObjectCoordinates(map, objects), ToolResult.OK];
    }

    removeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        const overlappingIndex = this.findObjectWithin(map, point, point);

        if (overlappingIndex === -1) {
            return [map, ToolResult.UNCHANGED];
        } else {
            const clearedObjects = this.getObjectCoordinates(map);
            clearedObjects.splice(overlappingIndex, 1);
            return [this.setObjectCoordinates(map, clearedObjects), ToolResult.OK];
        }
    }

    getTileSize(): number {
        return this.objectTile.tileSize;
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
        this.remainingObjectsCount = this.objectTile.maxInstances - placedCount;
        this.remainingObjectsCountSignal.set(this.remainingObjectsCount);
    }

    getRemainingObjectsCount(): Signal<number> {
        return this.remainingObjectsCountSignal.asReadonly();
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
        return map.flags;
    }

    protected setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap {
        map.flags = objects;
        return map;
    }
}

// TODO: Sprint 3: ShrineTools
