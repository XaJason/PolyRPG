import { NgOptimizedImage } from '@angular/common';
import { Component, EventEmitter, Input, Output, Signal, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Tile } from '@app/interfaces/core/tiles';

@Component({
    selector: 'app-editor-tool-button',
    imports: [MatIconModule, NgOptimizedImage, MatTooltipModule],
    templateUrl: './editor-tool-button.component.html',
    styleUrl: './editor-tool-button.component.scss',
})
export class EditorToolButtonComponent {
    readonly tile = input.required<Tile>();
    // TODO: Skipped for migration because:
    //  This input is used in a control flow expression (e.g. `@if` or `*ngIf`)
    //  and migrating would break narrowing currently.
    // TODO: Skipped for migration because:
    //  This input is used in a control flow expression (e.g. `@if` or `*ngIf`)
    //  and migrating would break narrowing currently.
    @Input() isActive: Signal<boolean> | undefined;
    // TODO: Skipped for migration because:
    //  This input is used in a control flow expression (e.g. `@if` or `*ngIf`)
    //  and migrating would break narrowing currently.
    // TODO: Skipped for migration because:
    //  This input is used in a control flow expression (e.g. `@if` or `*ngIf`)
    //  and migrating would break narrowing currently.
    @Input() remainingCount: Signal<number> | undefined;

    @Output() toolClicked = new EventEmitter<void>();

    protected onClick() {
        this.toolClicked.emit();
    }
}
