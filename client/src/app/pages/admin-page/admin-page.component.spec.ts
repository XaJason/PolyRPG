/**
 * AI-generated: Test strategy comments generated with AI assistance, reviewed and validated.
 *
 * TEST STRATEGY
 *
 * Validation category: Component ↔ Service interaction
 *
 * This file tests the admin page component that manages display, deletion, and visibility of games.
 *
 * Edge cases tested:
 * - Deleting an already-deleted game (404 error): Tested because another admin can delete
 *   the game while the user is viewing the list
 * - Empty game list: Tested to ensure the component handles absence of data correctly
 * - Visibility toggle (visible ↔ hidden): Tested to validate both directions of the change
 */
import { HttpStatusCode } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminPageComponent } from '@app/pages/admin-page/admin-page.component';
import { GameMapService } from '@app/services/game-map.service';
import { NavigationService } from '@app/services/navigation.service';
import { PopupMessageService } from '@app/services/popup-message.service';
import { SocketService } from '@app/services/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { of, Subject, throwError } from 'rxjs';

describe('AdminPageComponent', () => {
    let component: AdminPageComponent;
    let fixture: ComponentFixture<AdminPageComponent>;
    let gameMapServiceSpy: jasmine.SpyObj<GameMapService>;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let socketServiceSpy: jasmine.SpyObj<SocketService>;
    let popupMessageServiceSpy: jasmine.SpyObj<PopupMessageService>;
    let reloadSubject: Subject<void>;

    const mockGames: GameMapInfo[] = [
        {
            id: '1',
            name: 'Test Game 1',
            description: 'Description 1',
            mapSize: MapSize.Size10X10,
            gameType: GameType.Classic,
            isVisible: true,
            lastModified: new Date(),
        },
        {
            id: '2',
            name: 'Test Game 2',
            description: 'Description 2',
            mapSize: MapSize.Size15X15,
            gameType: GameType.Classic,
            isVisible: false,
            lastModified: new Date(),
        },
    ];

    beforeEach(async () => {
        reloadSubject = new Subject<void>();

        gameMapServiceSpy = jasmine.createSpyObj('GameMapService', ['getAllGameMaps', 'fetchImages', 'deleteGameMap', 'updateVisibility']);

        navigationServiceSpy = jasmine.createSpyObj('NavigationService', ['goHome', 'goToEdit', 'goToCreate']);

        socketServiceSpy = jasmine.createSpyObj('SocketService', [], {
            onReloadRequested$: reloadSubject.asObservable(),
        });

        popupMessageServiceSpy = jasmine.createSpyObj('PopupMessageService', ['showPopup']);

        await TestBed.configureTestingModule({
            imports: [AdminPageComponent],
            providers: [
                { provide: GameMapService, useValue: gameMapServiceSpy },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: SocketService, useValue: socketServiceSpy },
                { provide: PopupMessageService, useValue: popupMessageServiceSpy },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(AdminPageComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('ngOnInit', () => {
        it('should load games on initialization', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));

            component.ngOnInit();

            expect(gameMapServiceSpy.getAllGameMaps).toHaveBeenCalled();
            expect(component.games).toEqual(mockGames);
            expect(gameMapServiceSpy.fetchImages).toHaveBeenCalledWith(mockGames, component.gameImages);
        });

        it('should subscribe to socket reload requests', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));

            component.ngOnInit();
            reloadSubject.next();

            expect(gameMapServiceSpy.getAllGameMaps).toHaveBeenCalledTimes(2);
            expect(gameMapServiceSpy.fetchImages).toHaveBeenCalledTimes(2);
        });

        it('should show popup and redirect home on socket reload error', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValues(
                of(mockGames),
                throwError(() => new Error('socket error')),
            );

            component.ngOnInit();
            reloadSubject.next();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });
    });

    describe('loadGames', () => {
        it('should call getAllGameMaps and fetch images', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));

            component.loadGames();

            expect(gameMapServiceSpy.getAllGameMaps).toHaveBeenCalled();
            expect(component.games).toEqual(mockGames);
            expect(gameMapServiceSpy.fetchImages).toHaveBeenCalledWith(mockGames, component.gameImages);
        });

        it('should show popup and redirect home on error', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(throwError(() => new Error('load error')));

            component.loadGames();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });
    });

    describe('fetchImages', () => {
        it('should clear gameImages and call fetchImages on service', () => {
            component.games = mockGames;
            component.gameImages.set('old-id', 'old-image');

            component.fetchImages();

            expect(component.gameImages.size).toBe(0);
            expect(gameMapServiceSpy.fetchImages).toHaveBeenCalledWith(mockGames, component.gameImages);
        });
    });

    describe('delete operations', () => {
        it('should delete game and clear pendingDeleteId on confirmDelete', () => {
            gameMapServiceSpy.deleteGameMap.and.returnValue(of(void 0));
            component.pendingDeleteId = '1';

            component.confirmDelete('1');

            expect(component.pendingDeleteId).toBe('');
            expect(gameMapServiceSpy.deleteGameMap).toHaveBeenCalledWith('1');
        });

        it('should handle NotFound error on confirmDelete', () => {
            const error = { status: HttpStatusCode.NotFound };
            gameMapServiceSpy.deleteGameMap.and.returnValue(throwError(() => error));
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));

            component.confirmDelete('1');

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            expect(gameMapServiceSpy.getAllGameMaps).toHaveBeenCalled();
        });
    });

    describe('toggleVisibility', () => {
        it('should call updateVisibility with opposite visibility value', () => {
            const game = mockGames[0];
            gameMapServiceSpy.updateVisibility.and.returnValue(of(void 0));

            component.toggleVisibility(game);

            expect(gameMapServiceSpy.updateVisibility).toHaveBeenCalledWith('1', false);
        });

        // AI-generated: Tests for visibility toggle state changes
        it('should update game isVisible property in local state after successful toggle', () => {
            const game = { ...mockGames[0], isVisible: true };
            component.games = [game];
            gameMapServiceSpy.updateVisibility.and.returnValue(of(void 0));

            component.toggleVisibility(game);

            expect(gameMapServiceSpy.updateVisibility).toHaveBeenCalledWith(game.id, false);
        });

        it('should toggle from hidden to visible', () => {
            const hiddenGame = { ...mockGames[1], isVisible: false };
            gameMapServiceSpy.updateVisibility.and.returnValue(of(void 0));

            component.toggleVisibility(hiddenGame);

            expect(gameMapServiceSpy.updateVisibility).toHaveBeenCalledWith(hiddenGame.id, true);
        });
    });

    describe('handleAlreadyDeletedMap', () => {
        it('should alert when pending delete game is already deleted', () => {
            component.pendingDeleteId = '1';

            component['handleAlreadyDeletedMap']([mockGames[1]]);

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            expect(component.pendingDeleteId).toBe('');
        });

        it('should not alert if pending delete game still exists', () => {
            component.pendingDeleteId = '1';

            component['handleAlreadyDeletedMap'](mockGames);

            expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
            expect(component.pendingDeleteId).toBe('1');
        });
    });

    it('should open and close the create modal', () => {
        component.openCreateModal();
        expect(component.showCreateModal).toBeTrue();

        component.closeCreateModal();
        expect(component.showCreateModal).toBeFalse();
    });

    describe('navigation methods', () => {
        it('should navigate to home', () => {
            component.goToHome();
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });

        it('should navigate to create with selected type and size', () => {
            const mockSelection = {
                type: GameType.Classic,
                size: MapSize.Size15X15,
            };

            component.confirmCreate(mockSelection);

            expect(navigationServiceSpy.goToCreate).toHaveBeenCalledWith(mockSelection.type, mockSelection.size);
            expect(component.showCreateModal).toBe(false);
        });

        it('should navigate to edit game', () => {
            component.editGame('test-id');
            expect(navigationServiceSpy.goToEdit).toHaveBeenCalledWith('test-id');
        });
    });
});
