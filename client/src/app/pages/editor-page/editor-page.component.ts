import { Component, effect, inject, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarHorizontalPosition, MatSnackBarVerticalPosition } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { EditorTileAreaComponent } from '@app/components/editor/editor-tile-area/editor-tile-area.component';
import { EditorToolButtonComponent } from '@app/components/editor/editor-tool-button/editor-tool-button.component';
import { EditorService } from '@app/services/editor/editor.service';
import { DEFAULT_TILE_TYPE } from '@common/constants';
import { GameMap } from '@common/interface/game-map.interface';

const ADMIN_ROUTE = '/admin';

// Popup messages
const INVALID_NAME_DESCRIPTION_MESSAGE = 'Veuiller donner un nom et une description valide à votre niveau.';
const LEVEL_SAVED_SUCCESS_MESSAGE = 'Niveau sauvegardé avec succès!';
const UNKNOWN_ERROR_MESSAGE = 'Erreur du serveur inconnue!';

// Popup configuration
const HORIZONTAL_POSITION: MatSnackBarHorizontalPosition = 'end';
const VERTICAL_POSITION: MatSnackBarVerticalPosition = 'bottom';
const DURATION = 5000;

const NAME_INPUT_MAX_LENGTH = 25;
const DESCRIPTION_INPUT_MAX_LENGTH = 200;

@Component({
    selector: 'app-editor-page',
    imports: [MatIconModule, EditorTileAreaComponent, EditorToolButtonComponent, MatTooltipModule, FormsModule],
    templateUrl: './editor-page.component.html',
    styleUrl: './editor-page.component.scss',
})
export class EditorPageComponent implements OnInit {
    protected editorService = inject(EditorService);
    private snackBar = inject(MatSnackBar);

    @ViewChild(EditorTileAreaComponent) tileArea!: EditorTileAreaComponent;

    protected defaultTileType = DEFAULT_TILE_TYPE;

    protected nameInputMaxLength = NAME_INPUT_MAX_LENGTH;
    protected descriptionInputMaxLength = DESCRIPTION_INPUT_MAX_LENGTH;

    protected mapNameInput: WritableSignal<string> = signal('');
    protected mapDescriptionInput: WritableSignal<string> = signal('');

    constructor(
        private router: Router,
        private route: ActivatedRoute,
    ) {
        effect(() => {
            this.editorService.updateFields(this.mapNameInput(), this.mapDescriptionInput());
        });
    }

    ngOnInit(): void {
        const data = this.route.snapshot.data.editorData as GameMap;

        this.editorService.initialize(data);

        const mapInfo = this.editorService.getGameMap();
        this.mapNameInput.set(mapInfo.name);
        this.mapDescriptionInput.set(mapInfo.description);
    }

    private showPopup(message: string) {
        this.snackBar.open(message, '', {
            horizontalPosition: HORIZONTAL_POSITION,
            verticalPosition: VERTICAL_POSITION,
            duration: DURATION,
        });
    }

    protected onAdminClicked(): void {
        this.router.navigate([ADMIN_ROUTE]);
    }

    protected onSaveClicked(): void {
        this.mapNameInput.set(this.editorService.sanitizeInput(this.mapNameInput()));
        this.mapDescriptionInput.set(this.editorService.sanitizeInput(this.mapDescriptionInput()));

        this.snackBar.dismiss();

        if (this.editorService.isInputValid()) {
            // TODO: Improve error handling
            this.editorService.saveLevel(this.mapNameInput(), this.mapDescriptionInput(), this.tileArea.getPreviewImage()).subscribe({
                next: () => {
                    this.showPopup(LEVEL_SAVED_SUCCESS_MESSAGE);
                },
                error: () => {
                    this.showPopup(UNKNOWN_ERROR_MESSAGE);
                },
            });
        } else {
            this.showPopup(INVALID_NAME_DESCRIPTION_MESSAGE);
        }
    }

    protected onReinitializeClicked(): void {
        const [initialName, initialDescription] = this.editorService.reinitializeLevel();

        this.mapNameInput.set(initialName);
        this.mapDescriptionInput.set(initialDescription);
    }
}
