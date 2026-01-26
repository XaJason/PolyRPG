import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable, Subject } from 'rxjs';

export enum ToolResult {
    OK,
    UNCHANGED,
    IMPOSSIBLE,
}

export abstract class EditorTool {
    private active: boolean = false;
    private activeSubject: Subject<boolean> = new Subject<boolean>();

    constructor(
        private iconUrl: string,
        private name: string,
        private description: string,
    ) {}

    abstract placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult];

    setActive(state: boolean): void {
        this.active = state;
        this.activeSubject.next(this.active);
    }

    isActive(): boolean {
        return this.active;
    }

    getActiveObserver(): Observable<boolean> {
        return this.activeSubject.asObservable();
    }

    getIconUrl(): string {
        return this.iconUrl;
    }

    getName(): string {
        return this.name;
    }

    getDescription(): string {
        return this.description;
    }

    getToolTip(): string {
        return this.name + ': ' + this.description;
    }
}
