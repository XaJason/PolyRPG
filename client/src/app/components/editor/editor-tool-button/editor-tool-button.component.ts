import { NgOptimizedImage } from '@angular/common';
import { Component, input, output, WritableSignal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Tile } from '@app/interfaces/core/tiles.interface';

const ICON_SIZE = 64;

@Component({
    selector: 'app-editor-tool-button',
    imports: [MatIconModule, NgOptimizedImage],
    templateUrl: './editor-tool-button.component.html',
    styleUrl: './editor-tool-button.component.scss',
})
export class EditorToolButtonComponent {
    readonly tile = input.required<Tile>();
    readonly isActive = input<boolean>(false);
    readonly remainingCount = input<number | undefined>(undefined);
    readonly hoverInfoDestination = input<WritableSignal<string> | undefined>();
    protected iconSize = ICON_SIZE;

    readonly toolClicked = output<void>();

    protected onClick() {
        this.toolClicked.emit();
    }

    protected onHoverEnter() {
        this.hoverInfoDestination()?.set(this.tile().description);
    }

    protected onHoverExit() {
        this.hoverInfoDestination()?.set('');
    }
}
