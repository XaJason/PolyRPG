import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarHorizontalPosition, MatSnackBarVerticalPosition } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { EditorTileAreaComponent } from '@app/components/editor/editor-tile-area/editor-tile-area.component';
import { EditorPageData } from '@app/interfaces/editor/editor-page-data';
import { EditorService } from '@app/services/editor/editor.service';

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

    mapTitleInput = '';
    mapDescriptionInput = '';

    constructor(
        private router: Router,
        private route: ActivatedRoute,
    ) {}

    showPopup(message: string) {
        const horizontalPosition: MatSnackBarHorizontalPosition = 'end';
        const verticalPosition: MatSnackBarVerticalPosition = 'bottom';
        const duration = 5000;
        // const panelClass = 'error-snackbar';

        this.snackBar.open(message, '', {
            horizontalPosition,
            verticalPosition,
            duration,
            panelClass: 'error-snackbar',
        });
    }

    ngOnInit(): void {
        const data = this.route.snapshot.data.editorData as EditorPageData;

        this.editorService.initialize(data);

        const mapInfo = this.editorService.getGameMap();
        this.mapTitleInput = mapInfo.name;
        this.mapDescriptionInput = mapInfo.description;
    }

    onHomeClicked(): void {
        this.router.navigate(['/']);
    }

    onSaveClicked(): void {
        if (this.mapTitleInput === '' || this.mapDescriptionInput === '') {
            this.showPopup('Veuiller donner un nom et une description à votre niveau.');
            return;
        }

        this.snackBar.dismiss();

        this.editorService.saveLevel(this.mapTitleInput, this.mapDescriptionInput, this.tileArea.getPreviewImage()).subscribe({
            next: () => {
                this.showPopup('Niveau sauvegardé avec succès!');
            },
            error: (err: HttpErrorResponse) => {
                this.showPopup(`Erreur lors de la sauvegarde du niveau: ${err.status}`);
            },
        });
    }

    onReinitializeClicked(): void {
        const [initialName, initialDescription] = this.editorService.reinitializeLevel();

        this.mapTitleInput = initialName;
        this.mapDescriptionInput = initialDescription;
    }
}
