import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable, Subject } from 'rxjs';
import { EditorTool, ToolResult } from './tool';

export abstract class ObjectTool extends EditorTool {
    protected remainingObjectsCount: number = 0;
    private remainingObjectsSubject: Subject<number>;

    constructor(
        iconUrl: string,
        name: string,
        description: string,
        private maxInstanceCount: number = 1,
    ) {
        super(iconUrl, name, description);
    }

    abstract removeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult];

    setPlacedItemsCount(count: number): void {
        this.remainingObjectsCount = this.maxInstanceCount - count;
        this.remainingObjectsSubject.next(this.remainingObjectsCount);
    }

    getRemainingObjectsCountObserver(): Observable<number> {
        return this.remainingObjectsSubject.asObservable();
    }

    // Should probably be rethought
    static clearObjectsAtLocation(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        let modified = false;

        const startPointIndex = map.startPoints.findIndex((coord) => coord.x === point.x && coord.y === point.y);
        if (startPointIndex !== -1) {
            modified = true;
            map.startPoints.splice(startPointIndex, 1);
        }

        const flagIndex = map.flags.findIndex((coord) => coord.x === point.x && coord.y === point.y);
        if (flagIndex !== -1) {
            modified = true;
            map.flags.splice(flagIndex, 1);
        }

        return [map, modified ? ToolResult.OK : ToolResult.UNCHANGED];
    }
}

export class StartingPointTool extends ObjectTool {
    placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        if (this.remainingObjectsCount <= 0) return [map, ToolResult.IMPOSSIBLE];

        const [clearedMap] = ObjectTool.clearObjectsAtLocation(map, point);

        clearedMap.startPoints.push(point);

        return [map, ToolResult.OK];
    }

    removeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        return ObjectTool.clearObjectsAtLocation(map, point);
    }
}

export class FlagTool extends ObjectTool {
    placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        if (this.remainingObjectsCount <= 0) return [map, ToolResult.IMPOSSIBLE];

        const [clearedMap] = ObjectTool.clearObjectsAtLocation(map, point);

        clearedMap.flags.push(point);

        return [map, ToolResult.OK];
    }

    removeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        return ObjectTool.clearObjectsAtLocation(map, point);
    }
}

// TODO: Sprint 3: ShrineTools
