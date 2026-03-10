import { NgOptimizedImage } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { EDITOR_TOOL_BUTTON_ICON_SIZE } from '@app/constants/editor.constants';
import { Tile } from '@app/interfaces/core/tiles.interface';

@Component({
    selector: 'app-editor-tool-button',
    imports: [MatIconModule, NgOptimizedImage, MatTooltipModule],
    templateUrl: './editor-tool-button.component.html',
    styleUrl: './editor-tool-button.component.scss',
})
export class EditorToolButtonComponent {
    public readonly tile = input.required<Tile>();
    public readonly isActive = input<boolean>(false);
    public readonly tooltip = input.required<string>;
    public readonly remainingCount = input<number | undefined>(undefined);
    protected iconSize = EDITOR_TOOL_BUTTON_ICON_SIZE;

    public readonly toolClicked = output<void>();

    protected onClick() {
        this.toolClicked.emit();
    }
}
