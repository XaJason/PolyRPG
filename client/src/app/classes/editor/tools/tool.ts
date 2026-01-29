import { signal, Signal, WritableSignal } from '@angular/core';
import { Tile } from '@app/interfaces/core/tiles';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';

export enum ToolResult {
    OK,
    UNCHANGED,
    IMPOSSIBLE,
}

export abstract class EditorTool {
    private activeSignal: WritableSignal<boolean> = signal(false);

    constructor(private tile: Tile) {}

    abstract placeTile(map: GameMap, point: Coordinate, isDragging: boolean): ToolResult;

    setActive(state: boolean): void {
        this.activeSignal.set(state);
    }

    isActive(): Signal<boolean> {
        return this.activeSignal.asReadonly();
    }

    textureUrl(): string {
        return this.tile.textureUrl;
    }

    getName(): string {
        return this.tile.name;
    }

    getDescription(): string {
        return this.tile.description;
    }
}
