import { signal, Signal, WritableSignal } from '@angular/core';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';

export abstract class EditorTool {
    private activeSignal: WritableSignal<boolean> = signal(false);

    abstract attemptPlaceTile(map: GameMap, point: Coordinate): ToolResult;

    setActive(state: boolean): void {
        this.activeSignal.set(state);
    }

    isActive(): Signal<boolean> {
        return this.activeSignal.asReadonly();
    }
}
