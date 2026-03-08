import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { EditorLevelInfoSidebarComponent } from '@app/components/editor/editor-level-info-sidebar/editor-level-info-sidebar.component';
import { EditorTileAreaComponent } from '@app/components/editor/editor-tile-area/editor-tile-area.component';
import { EditorToolsSidebarComponent } from '@app/components/editor/editor-tools-sidebar/editor-tools-sidebar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import {
    EDITOR_ERROR_TYPE_MESSAGES,
    EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE,
    IMPOSSIBLE_PLACEMENT_MESSAGE,
    INVALID_NAME_DESCRIPTION_MESSAGE,
    SAVED_SUCCESSFULLY_MESSAGE,
    TEXTURE_LOAD_ERROR_MESSAGE,
} from '@app/constants/editor.constants';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { ErrorTypeMessages } from '@app/interfaces/editor/error-type-messages.interface';
import { ErrorResponse } from '@app/interfaces/error.interface';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { EditorService } from '@app/services/editor/editor.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { DEFAULT_TILE_TYPE, MAX_GAME_MAP_DESCRIPTION_LENGTH, MAX_GAME_MAP_NAME_LENGTH } from '@common/constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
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
    ],
    templateUrl: './editor-page.component.html',
    styleUrl: './editor-page.component.scss',
})
export class EditorPageComponent implements OnInit {
    private editorService = inject(EditorService);
    private navigationService = inject(NavigationService);
    private popupMessageService = inject(PopupMessageService);
    private route = inject(ActivatedRoute);
    private readonly errorTypeMessages: ErrorTypeMessages = EDITOR_ERROR_TYPE_MESSAGES;

    protected readonly navbarHomeOverride: NavBarButton = {
        icon: 'arrow_back',
        action: () => this.goToAdmin(),
    };

    protected readonly navbarButtons: NavBarButton[] = [
        {
            icon: 'restart_alt',
            action: () => this.onReinitializeClicked(),
        },
        {
            icon: 'save',
            action: () => this.onSaveClicked(),
        },
    ];

    protected hoveredTileInfo: WritableSignal<string> = signal('');

    public readonly tileArea = viewChild.required(EditorTileAreaComponent);

    protected defaultMapTerrainType = DEFAULT_TILE_TYPE;

    protected nameInputMaxLength = MAX_GAME_MAP_NAME_LENGTH;
    protected descriptionInputMaxLength = MAX_GAME_MAP_DESCRIPTION_LENGTH;

    protected mapNameInput: WritableSignal<string> = signal('');
    protected mapDescriptionInput: WritableSignal<string> = signal('');

    public ngOnInit(): void {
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

    protected onSaveClicked(): void {
        const sanitizedName = this.mapNameInput().trim();
        const sanitizedDescription = this.mapDescriptionInput().trim();

        this.mapNameInput.set(sanitizedName);
        this.mapDescriptionInput.set(sanitizedDescription);
        this.editorService.updateFields(sanitizedName, sanitizedDescription);

        this.popupMessageService.dismissPopup();

        if (this.editorService.isInputValid()) {
            this.editorService.saveMap(this.tileArea().createMapPreviewImage()).subscribe({
                next: () => {
                    this.popupMessageService.showPopup(SAVED_SUCCESSFULLY_MESSAGE);
                    this.goToAdmin();
                },
                error: (error: HttpErrorResponse) => this.handleSaveError(error),
            });
        } else {
            this.popupMessageService.showPopup(INVALID_NAME_DESCRIPTION_MESSAGE);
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
            this.popupMessageService.showPopup(errorMessage);
        } else if (typeof response.message === 'string' && response.message.length > 0) {
            this.popupMessageService.showPopup(`${typeMessage}:\n• ${response.message}`);
        } else {
            this.popupMessageService.showPopup(EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE);
        }
    }

    protected onReinitializeClicked(): void {
        const [initialName, initialDescription] = this.editorService.reinitializeMap();

        this.mapNameInput.set(initialName);
        this.mapDescriptionInput.set(initialDescription);
    }

    protected onTilePlacementResult(result: ToolResult): void {
        if (result === ToolResult.Impossible) {
            this.popupMessageService.showPopup(IMPOSSIBLE_PLACEMENT_MESSAGE);
        } else {
            this.popupMessageService.dismissPopup();
        }
    }

    protected onTexturesLoadError(): void {
        this.popupMessageService.showPopup(TEXTURE_LOAD_ERROR_MESSAGE);
    }

    protected get terrainTiles(): TerrainTile[] {
        return this.editorService.getTerrainTiles();
    }

    protected get objectTiles(): ObjectTile[] {
        return this.editorService.getObjectTiles();
    }

    protected isTerrainToolActive(type: MapTerrainType): Signal<boolean> | undefined {
        return this.editorService.getTerrainToolActive(type);
    }

    protected isObjectToolActive(type: MapObjectType): Signal<boolean> | undefined {
        return this.editorService.getObjectToolActive(type);
    }

    protected getObjectToolRemainingCount(type: MapObjectType): Signal<number> | undefined {
        return this.editorService.getObjectToolRemainingCount(type);
    }

    protected setActiveTerrainTool(type: MapTerrainType): void {
        this.editorService.setActiveTerrainTool(type);
    }

    protected setActiveObjectTool(type: MapObjectType): void {
        this.editorService.setActiveObjectTool(type);
    }
}
