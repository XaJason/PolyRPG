import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarHorizontalPosition, MatSnackBarVerticalPosition } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { EditorTileAreaComponent } from '@app/components/editor/editor-tile-area/editor-tile-area.component';
import { EditorToolButtonComponent } from '@app/components/editor/editor-tool-button/editor-tool-button.component';
import { EditorPageData } from '@app/interfaces/editor/editor-page-data.interface';
import { EditorService } from '@app/services/editor/editor.service';

const HOME_ROUTE = '/';

// Popup messages
const MISSING_NAME_OR_DESCRIPTION_MESSAGE = 'Veuiller donner un nom et une description à votre niveau.';
const LEVEL_SAVED_SUCCESS_MESSAGE = 'Niveau sauvegardé avec succès!';
const UNKNOWN_ERROR_MESSAGE = 'Erreur du serveur inconnue!';

// Popup configuration
const HORIZONTAL_POSITION: MatSnackBarHorizontalPosition = 'end';
const VERTICAL_POSITION: MatSnackBarVerticalPosition = 'bottom';
const DURATION = 5000;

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

    protected mapNameInput = '';
    protected mapDescriptionInput = '';

    constructor(
        private router: Router,
        private route: ActivatedRoute,
    ) {}

    ngOnInit(): void {
        const data = this.route.snapshot.data.editorData as EditorPageData;

        this.editorService.initialize(data);

        const mapInfo = this.editorService.getGameMap();
        this.mapNameInput = mapInfo.name;
        this.mapDescriptionInput = mapInfo.description;
    }

    private showPopup(message: string) {
        this.snackBar.open(message, '', {
            horizontalPosition: HORIZONTAL_POSITION,
            verticalPosition: VERTICAL_POSITION,
            duration: DURATION,
        });
    }

    protected onHomeClicked(): void {
        this.router.navigate([HOME_ROUTE]);
    }

    protected onSaveClicked(): void {
        if (this.mapNameInput === '' || this.mapDescriptionInput === '') {
            this.showPopup(MISSING_NAME_OR_DESCRIPTION_MESSAGE);
            return;
        }

        this.snackBar.dismiss();

        // TODO: Improve error handling
        this.editorService.saveLevel(this.mapNameInput, this.mapDescriptionInput, this.tileArea.getPreviewImage()).subscribe({
            next: () => {
                this.showPopup(LEVEL_SAVED_SUCCESS_MESSAGE);
            },
            error: () => {
                this.showPopup(UNKNOWN_ERROR_MESSAGE);
            },
        });
    }

    protected onReinitializeClicked(): void {
        const [initialName, initialDescription] = this.editorService.reinitializeLevel();

        this.mapNameInput = initialName;
        this.mapDescriptionInput = initialDescription;
    }
}
