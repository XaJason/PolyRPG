import { signal, Signal, WritableSignal } from '@angular/core';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';

export abstract class EditorTool {
    private activeSignal: WritableSignal<boolean> = signal(false);

    public abstract attemptPlaceTile(map: GameMap, point: Coordinate): ToolResult;

    public setActive(state: boolean): void {
        this.activeSignal.set(state);
    }

    public isActive(): Signal<boolean> {
        return this.activeSignal.asReadonly();
    }
}
