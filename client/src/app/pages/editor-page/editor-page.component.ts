import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal, viewChild, WritableSignal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { EditorLevelInfoSidebarComponent } from '@app/components/editor/editor-level-info-sidebar/editor-level-info-sidebar.component';
import { EditorTileAreaComponent } from '@app/components/editor/editor-tile-area/editor-tile-area.component';
import { EditorToolsSidebarComponent } from '@app/components/editor/editor-tools-sidebar/editor-tools-sidebar.component';
import { ConfirmationModalComponent } from '@app/components/modals/confirmation-modal/confirmation-modal.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import {
    buildValidationErrorNotification,
    EDITOR_ERROR_TYPE_MESSAGES,
    EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE,
    INVALID_NAME_DESCRIPTION_MESSAGE,
    SAVED_SUCCESSFULLY_MESSAGE,
} from '@app/constants/editor.constants';
import { ErrorTypeMessages } from '@app/interfaces/editor/error-type-messages.interface';
import { ErrorResponse } from '@app/interfaces/error.interface';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { EditorService } from '@app/services/editor/editor.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { GameMap } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-editor-page',
    imports: [
        MatIconModule,
        EditorTileAreaComponent,
        MatTooltipModule,
        NavBarComponent,
        EditorLevelInfoSidebarComponent,
        EditorToolsSidebarComponent,
        ConfirmationModalComponent,
    ],
    templateUrl: './editor-page.component.html',
    styleUrl: './editor-page.component.scss',
})
export class EditorPageComponent implements OnInit {
    private editorService = inject(EditorService);
    private navigationService = inject(NavigationService);
    private notificationService = inject(NotificationService);
    private route = inject(ActivatedRoute);
    private readonly errorTypeMessages: ErrorTypeMessages = EDITOR_ERROR_TYPE_MESSAGES;

    protected readonly navbarHomeOverride: NavBarButton = {
        id: 0,
        icon: 'arrow_back',
        action: () => this.displayQuitModal.set(true),
    };

    protected readonly navbarButtons: NavBarButton[] = [
        {
            id: 0,
            icon: 'restart_alt',
            action: () => this.onReinitializeClicked(),
        },
        {
            id: 1,
            icon: 'save',
            action: () => this.onSaveClicked(),
        },
    ];

    protected readonly displayQuitModal = signal(false);
    protected readonly exitModalDescription = this.editorService.isCreatingNewMap()
        ? `Votre jeu ne sera pas créé.`
        : 'Vos modifications ne seront pas enregistrées.';

    protected hoveredTileInfo: WritableSignal<string> = signal('');

    readonly tileArea = viewChild.required(EditorTileAreaComponent);

    protected mapNameInput: WritableSignal<string> = signal('');
    protected mapDescriptionInput: WritableSignal<string> = signal('');

    ngOnInit(): void {
        const routeSnapshot = this.route.snapshot;
        const routeData = routeSnapshot.data;
        const data = routeData.editorData as GameMap;

        this.editorService.initialize(data);

        const mapInfo = this.editorService.getGameMap();
        this.mapNameInput.set(mapInfo.name);
        this.mapDescriptionInput.set(mapInfo.description);
    }

    protected goToAdmin(): void {
        this.navigationService.goToAdmin();
    }

    protected async onSaveClicked(): Promise<void> {
        const sanitizedName = this.mapNameInput().trim();
        const sanitizedDescription = this.mapDescriptionInput().trim();

        this.mapNameInput.set(sanitizedName);
        this.mapDescriptionInput.set(sanitizedDescription);
        this.editorService.updateFields(sanitizedName, sanitizedDescription);

        this.notificationService.dismissAll();

        if (this.editorService.isInputValid()) {
            try {
                const previewFile = await this.tileArea().createMapPreviewFile();
                this.editorService.saveMap(previewFile).subscribe({
                    next: () => {
                        this.notificationService.show(SAVED_SUCCESSFULLY_MESSAGE);
                        this.goToAdmin();
                    },
                    error: (error: HttpErrorResponse) => this.handleSaveError(error),
                });
            } catch {
                this.notificationService.show(EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE);
            }
        } else {
            this.notificationService.show(INVALID_NAME_DESCRIPTION_MESSAGE);
        }
    }

    private handleSaveError(error: HttpErrorResponse): void {
        const response = error.error as ErrorResponse;
        const typeMessage = this.errorTypeMessages[response.type];
        const messages = response.messages;

        if (Array.isArray(messages) && messages.length > 0) {
            let errorMessage = `${typeMessage}:`;
            for (const message of messages) {
                errorMessage += `\n• ${message}`;
            }

            const multipleErrors = messages.length > 1;
            this.notificationService.show(buildValidationErrorNotification(errorMessage, multipleErrors));
        } else if (typeof response.message === 'string' && response.message.length > 0) {
            this.notificationService.show(buildValidationErrorNotification(`${typeMessage}:\n• ${response.message}`));
        } else {
            this.notificationService.show(EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE);
        }
    }

    protected onReinitializeClicked(): void {
        const [initialName, initialDescription] = this.editorService.reinitializeMap();

        this.mapNameInput.set(initialName);
        this.mapDescriptionInput.set(initialDescription);
    }
}
