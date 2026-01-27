import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarHorizontalPosition, MatSnackBarVerticalPosition } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { EditorTileAreaComponent } from '@app/components/editor/editor-tile-area/editor-tile-area.component';
import { EditorPageData } from '@app/interfaces/editor/editor-page-data.interface';
import { EditorService } from '@app/services/editor/editor.service';

const HOME_ROUTE = '/';

// Popup messages
const MISSING_NAME_OR_DESCRIPTION = 'Veuiller donner un nom et une description à votre niveau.';
const LEVEL_SAVED_SUCCESS = 'Niveau sauvegardé avec succès!';
const LEVEL_SAVED_ERROR = (error: string) => {
    return `Erreur lors de la sauvegarde du niveau: ${error}`;
};

// TODO: Standardize message type titles as enum?
const SUCCESS_MESSAGE_TITLE = '200';

// Popup configuration
const HORIZONTAL_POSITION: MatSnackBarHorizontalPosition = 'end';
const VERTICAL_POSITION: MatSnackBarVerticalPosition = 'bottom';
const DURATION = 5000;

@Component({
    selector: 'app-editor-page',
    imports: [MatIconModule, EditorTileAreaComponent, MatTooltipModule, FormsModule],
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
            this.showPopup(MISSING_NAME_OR_DESCRIPTION);
            return;
        }

        this.snackBar.dismiss();

        this.editorService.saveLevel(this.mapNameInput, this.mapDescriptionInput, this.tileArea.getPreviewImage()).subscribe({
            next: ([mapResponse, previewResponse]) => {
                if (mapResponse.title === previewResponse.title && mapResponse.title === SUCCESS_MESSAGE_TITLE) {
                    this.showPopup(LEVEL_SAVED_SUCCESS);
                } else {
                    this.showPopup(mapResponse.body);
                }
            },
            error: (error: HttpErrorResponse) => {
                this.showPopup(LEVEL_SAVED_ERROR(error.name));
            },
        });
    }

    protected onReinitializeClicked(): void {
        const [initialName, initialDescription] = this.editorService.reinitializeLevel();

        this.mapNameInput = initialName;
        this.mapDescriptionInput = initialDescription;
    }
}
