import { Component, input, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAX_GAME_MAP_DESCRIPTION_LENGTH, MAX_GAME_MAP_NAME_LENGTH } from '@common/constants';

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

    protected nameInputMaxLength = MAX_GAME_MAP_NAME_LENGTH;
    protected descriptionInputMaxLength = MAX_GAME_MAP_DESCRIPTION_LENGTH;
}
