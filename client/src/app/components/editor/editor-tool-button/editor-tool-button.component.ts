import { NgOptimizedImage } from '@angular/common';
import { Component, EventEmitter, Input, Output, Signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Tile } from '@app/interfaces/core/tiles';

@Component({
    selector: 'app-editor-tool-button',
    standalone: true,
    imports: [MatIconModule, NgOptimizedImage, MatTooltipModule],
    templateUrl: './editor-tool-button.component.html',
    styleUrl: './editor-tool-button.component.scss',
})
export class EditorToolButtonComponent {
    @Input() tile!: Tile;
    @Input() isActive: Signal<boolean> | undefined;
    @Input() remainingCount: Signal<number> | undefined;

    @Output() toolClicked = new EventEmitter<void>();

    protected onClick() {
        this.toolClicked.emit();
    }
}
