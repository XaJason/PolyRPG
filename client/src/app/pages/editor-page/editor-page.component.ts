import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, OnInit, signal, ViewChild, WritableSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { EditorTileAreaComponent } from '@app/components/editor/editor-tile-area/editor-tile-area.component';
import { EditorToolButtonComponent } from '@app/components/editor/editor-tool-button/editor-tool-button.component';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { EditorService } from '@app/services/editor.service';
import { NavigationService } from '@app/services/navigation.service';
import { DEFAULT_TILE_TYPE, DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { ErrorResponse } from '@common/interface/error.interface';
import { GameMap } from '@common/interface/game-map.interface';

// Popup messages
const INVALID_NAME_DESCRIPTION_MESSAGE = 'Veuiller donner un nom et une description valide à votre niveau.';
const UNKNOWN_ERROR_MESSAGE = 'Erreur du serveur inconnue!';
const IMPOSSIBLE_PLACEMENT_MESSAGE = 'Placement impossible à cet endroit.';

const ERROR_TYPE_MESSAGES = {
    [ErrorType.NotFound]: 'Niveau non trouvé',
    [ErrorType.Conflict]: 'Erreur de conflit',
    [ErrorType.Internal]: 'Erreur serveur',
    [ErrorType.Validation]: 'Erreur.s de validation',
};

// Popup configuration
const SNACKBAR_CONFIG: MatSnackBarConfig = {
    horizontalPosition: 'end',
    verticalPosition: 'top',
    duration: 5000,
};

@Component({
    selector: 'app-editor-page',
    standalone: true,
    imports: [MatIconModule, EditorTileAreaComponent, EditorToolButtonComponent, MatTooltipModule, FormsModule],
    templateUrl: './editor-page.component.html',
    styleUrl: './editor-page.component.scss',
})
export class EditorPageComponent implements OnInit {
    protected editorService = inject(EditorService);
    private navigationService = inject(NavigationService);
    private snackBar = inject(MatSnackBar);
    private route = inject(ActivatedRoute);

    @ViewChild(EditorTileAreaComponent) tileArea!: EditorTileAreaComponent;

    protected defaultTileType = DEFAULT_TILE_TYPE;

    protected nameInputMaxLength = NAME_MAX_LENGTH;
    protected descriptionInputMaxLength = DESCRIPTION_MAX_LENGTH;

    protected mapNameInput: WritableSignal<string> = signal('');
    protected mapDescriptionInput: WritableSignal<string> = signal('');

    constructor() {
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

    protected goToAdmin(): void {
        this.navigationService.goToAdmin();
    }

    protected onSaveClicked(): void {
        this.mapNameInput.set(this.editorService.sanitizeInput(this.mapNameInput()));
        this.mapDescriptionInput.set(this.editorService.sanitizeInput(this.mapDescriptionInput()));

        this.snackBar.dismiss();

        if (this.editorService.isInputValid()) {
            this.editorService.saveMap(this.mapNameInput(), this.mapDescriptionInput(), this.tileArea.createMapPreviewImage()).subscribe({
                next: () => {
                    this.goToAdmin();
                },
                error: (error: HttpErrorResponse) => {
                    const response = error.error as ErrorResponse;
                    const typeMessage = ERROR_TYPE_MESSAGES[response.type];

                    if (response.messages !== undefined) {
                        let errorMessage = `${typeMessage}:`;
                        for (const message of response.messages) {
                            errorMessage += `\n• ${message}`;
                        }
                        this.showPopup(errorMessage);
                    } else if (response.message !== undefined) {
                        this.showPopup(`${typeMessage}:\n• ${response.message}`);
                    } else {
                        this.showPopup(UNKNOWN_ERROR_MESSAGE);
                    }
                },
            });
        } else {
            this.showPopup(INVALID_NAME_DESCRIPTION_MESSAGE);
        }
    }

    protected onReinitializeClicked(): void {
        const [initialName, initialDescription] = this.editorService.reinitializeMap();

        this.mapNameInput.set(initialName);
        this.mapDescriptionInput.set(initialDescription);
    }

    protected onTilePlacementResult(result: ToolResult): void {
        if (result === ToolResult.IMPOSSIBLE) {
            this.showPopup(IMPOSSIBLE_PLACEMENT_MESSAGE);
        } else {
            this.snackBar.dismiss();
        }
    }

    private showPopup(message: string) {
        this.snackBar.open(message, '', SNACKBAR_CONFIG);
    }
}
