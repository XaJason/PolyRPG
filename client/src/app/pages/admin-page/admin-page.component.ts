import { CommonModule } from '@angular/common';
import { HttpStatusCode } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AdminGameCardComponent } from '@app/components/admin-game-card/admin-game-card.component';
import { GameModalComponent } from '@app/components/game-modal/game-modal.component';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { DeleteAction } from '@app/enums/delete-action.enum';
import { GameMapService } from '@app/services/game-map.service';
import { NavigationService } from '@app/services/navigation.service';
import { SocketService } from '@app/services/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
    selector: 'app-admin-page',
    templateUrl: './admin-page.component.html',
    styleUrls: ['./admin-page.component.scss'],
    imports: [CommonModule, AdminGameCardComponent, HomeButtonComponent, GameModalComponent, NoGamesComponent, MatIconModule],
})
export class AdminPageComponent implements OnInit, OnDestroy {
    games: GameMapInfo[] = [];
    gameImages: Map<string, string> = new Map();
    pendingDeleteId: string = '';

    showCreateModal = false;
    selectedType: GameType = GameType.Classic;
    selectedSize: MapSize = MapSize.Size10X10;

    gameType = GameType;
    mapSize = MapSize;
    private destroy$ = new Subject<void>();

    constructor(
        private gameService: GameMapService,
        private navigationService: NavigationService,
        private socketService: SocketService,
    ) {}

    ngOnInit(): void {
        this.loadGames();

        this.socketService.onReloadRequested$.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.gameService.getAllGameMaps().subscribe({
                next: (newData: GameMapInfo[]) => {
                    this.handleAlreadyDeletedMap(newData);
                    this.games = newData || [];
                    this.fetchImages();
                },
                error: (err) => {
                    alert(`Erreur lors du chargement des parties dans le socket: ${err}`);
                },
            });
        });
    }

    private handleAlreadyDeletedMap(newData: GameMapInfo[]): void {
        if (!this.pendingDeleteId) return;

        const exists = newData.some((game) => game.id === this.pendingDeleteId);
        if (exists) return;

        alert('Le jeu que vous vouliez supprimer a été supprimé par un autre utilisateur.');
        this.pendingDeleteId = '';
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    loadGames(): void {
        this.gameService.getAllGameMaps().subscribe({
            next: (data: GameMapInfo[]) => {
                this.games = data || [];
                this.fetchImages();
            },
            error: (err) => {
                alert(`Erreur lors du chargement des parties: ${err}`);
            },
        });
    }

    fetchImages(): void {
        this.gameImages.clear();
        this.gameService.fetchImages(this.games, this.gameImages);
    }

    // AI use declaration. This management was suggested by claude
    handleDeleteAction(event: { selectedAction: DeleteAction; id: string }): void {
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
                    alert('Ce jeu a déjà été supprimé par un autre utilisateur.');
                }
                this.loadGames();
            },
        });
    }

    toggleVisibility(game: GameMapInfo): void {
        const newVisibility = !game.isVisible;
        this.gameService.updateVisibility(game.id, newVisibility).subscribe({
            error: (err) => {
                alert(`Erreur du changement de la visibilité de la partie ${game.id}: ${err}`);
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

    confirmCreate(): void {
        this.navigationService.goToCreate(this.selectedType, this.selectedSize);
        this.closeCreateModal();
    }
    editGame(id: string): void {
        this.navigationService.goToEdit(id);
    }

    goToHome(): void {
        this.navigationService.goHome();
    }
}
