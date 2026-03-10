import { Component, input, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'app-editor-level-info-sidebar',
    imports: [FormsModule],
    templateUrl: './editor-level-info-sidebar.component.html',
    styleUrl: './editor-level-info-sidebar.component.scss',
})
export class EditorLevelInfoSidebarComponent {
    public readonly mapNameInput = input.required<WritableSignal<string>>();
    public readonly mapDescriptionInput = input.required<WritableSignal<string>>();
    public readonly hoveredTileInfo = input.required<WritableSignal<string>>();

    public readonly nameInputMaxLength = input.required<number>();
    public readonly descriptionInputMaxLength = input.required<number>();
}
