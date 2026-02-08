import { CommonModule } from '@angular/common';
import { HttpStatusCode } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { AdminGameCardComponent } from '@app/components/admin-game-card/admin-game-card.component';
import { GameModalComponent } from '@app/components/game-modal/game-modal.component';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { DeleteAction } from '@app/enums/delete-action.enum';
import { GameSelection } from '@app/interfaces/admin/game-selection.interface';
import { DeleteActionData } from '@app/interfaces/delete-action-data.interface';
import { GameMapService } from '@app/services/game-map.service';
import { NavigationService } from '@app/services/navigation.service';
import { PopupMessageService } from '@app/services/popup-message.service';
import { SocketService } from '@app/services/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';

const GAME_ALREADY_DELETED_MESSAGE = 'Ce jeu a déjà été supprimé par un autre utilisateur.';
const WEB_SOCKET_ERROR_MESSAGE = 'Erreur lors du chargement des parties dans le socket.';
const MAP_LOADING_ERROR_MESSAGE = 'Erreur lors du chargement des parties.';
const VISIBILITY_CHANGE_ERROR_MESSAGE = 'Erreur lors changement de la visibilité du niveau.';

@Component({
    selector: 'app-admin-page',
    templateUrl: './admin-page.component.html',
    styleUrls: ['./admin-page.component.scss'],
    imports: [CommonModule, AdminGameCardComponent, HomeButtonComponent, GameModalComponent, NoGamesComponent, MatIconModule],
})
export class AdminPageComponent implements OnInit {
    private destroyRef = inject(DestroyRef);
    private gameService = inject(GameMapService);
    private navigationService = inject(NavigationService);
    private socketService = inject(SocketService);
    private popupMessageService = inject(PopupMessageService);

    games: GameMapInfo[] = [];
    gameImages: Map<string, string> = new Map();
    pendingDeleteId: string = '';

    showCreateModal = false;
    selectedType: GameType = GameType.Classic;
    selectedSize: MapSize = MapSize.Size10X10;

    ngOnInit(): void {
        this.loadGames();

        this.socketService.onReloadRequested$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.gameService.getAllGameMaps().subscribe({
                next: (newData: GameMapInfo[]) => {
                    this.handleAlreadyDeletedMap(newData || []);
                    this.games = newData || [];
                    this.fetchImages();
                },
                error: () => {
                    this.popupMessageService.showPopup(WEB_SOCKET_ERROR_MESSAGE);
                    this.navigationService.goHome();
                },
            });
        });
    }

    private handleAlreadyDeletedMap(newData: GameMapInfo[]): void {
        if (!this.pendingDeleteId) return;

        const exists = newData.some((game) => game.id === this.pendingDeleteId);
        if (exists) return;

        this.popupMessageService.showPopup(GAME_ALREADY_DELETED_MESSAGE);
        this.pendingDeleteId = '';
    }

    loadGames(): void {
        this.gameService.getAllGameMaps().subscribe({
            next: (data: GameMapInfo[]) => {
                this.games = data || [];
                this.fetchImages();
            },
            error: () => {
                this.popupMessageService.showPopup(MAP_LOADING_ERROR_MESSAGE);
                this.navigationService.goHome();
            },
        });
    }

    fetchImages(): void {
        this.gameImages.clear();
        this.gameService.fetchImages(this.games, this.gameImages);
    }

    // AI use declaration. This management was suggested by claude
    handleDeleteAction(event: DeleteActionData): void {
        switch (event.selectedAction) {
            case DeleteAction.Request:
                this.pendingDeleteId = event.id;
                break;
            case DeleteAction.Cancel:
                this.pendingDeleteId = '';
                break;
            case DeleteAction.Confirm:
                this.confirmDelete(event.id);
                break;
        }
    }

    confirmDelete(id: string): void {
        this.pendingDeleteId = '';

        this.gameService.deleteGameMap(id).subscribe({
            error: (err) => {
                if (err.status === HttpStatusCode.NotFound) {
                    this.popupMessageService.showPopup(GAME_ALREADY_DELETED_MESSAGE);
                }
                this.loadGames();
            },
        });
    }

    toggleVisibility(game: GameMapInfo): void {
        const newVisibility = !game.isVisible;
        this.gameService.updateVisibility(game.id, newVisibility).subscribe({
            error: () => {
                this.popupMessageService.showPopup(VISIBILITY_CHANGE_ERROR_MESSAGE);
            },
        });
    }

    openCreateModal(): void {
        this.showCreateModal = true;
    }
    closeCreateModal(): void {
        this.showCreateModal = false;
    }

    selectType(type: GameType): void {
        this.selectedType = type;
    }
    selectSize(size: MapSize): void {
        this.selectedSize = size;
    }

    confirmCreate(selection: GameSelection): void {
        this.navigationService.goToCreate(selection.type, selection.size);
        this.closeCreateModal();
    }

    editGame(id: string): void {
        this.navigationService.goToEdit(id);
    }

    goToHome(): void {
        this.navigationService.goHome();
    }
}
