/**
 * AI-generated: Test strategy comments generated with AI assistance, reviewed and validated and tests refactored by AI to switch to bracket notation after changing the property and method visibility for the admin page component.
 *
 * TEST STRATEGY
 *
 * Validation category: Component ↔ Service interaction
 * This file tests the admin page component that manages display, deletion, and visibility of games.
 *
 * Edge cases tested:
 * - Deleting an already-deleted game (404 error): Tested because another admin can delete
 *   the game while the user is viewing the list
 * - Empty game list: Tested to ensure the component handles absence of data correctly
 * - Visibility toggle (visible ↔ hidden): Tested to validate both directions of the change
 */
import { HttpStatusCode } from '@angular/common/http';
import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DeleteAction } from '@app/enums/delete-action.enum';
import { AdminPageComponent } from '@app/pages/admin-page/admin-page.component';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { of, Subject, throwError } from 'rxjs';

describe('AdminPageComponent', () => {
    let component: AdminPageComponent;
    let gameMapServiceSpy: jasmine.SpyObj<GameMapService>;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let notificationServiceSpy: jasmine.SpyObj<NotificationService>;
    let reloadSubject: Subject<void>;
    let gameMapUpdatedSubject: Subject<void>;

    const mockGames: GameMapInfo[] = [
        {
            id: '1',
            name: 'Test Game 1',
            description: 'Description 1',
            mapSize: MapSize.Size10X10,
            gameType: GameType.Classic,
            isVisible: true,
            lastModified: new Date(),
            previewUrl: 'url',
            previewVersion: '1',
            previewFormat: 'image/png' as any,
        },
        {
            id: '2',
            name: 'Test Game 2',
            description: 'Description 2',
            mapSize: MapSize.Size15X15,
            gameType: GameType.Classic,
            isVisible: false,
            lastModified: new Date(),
            previewUrl: 'url',
            previewVersion: '1',
            previewFormat: 'image/png' as any,
        },
    ];

    beforeEach(() => {
        reloadSubject = new Subject<void>();
        gameMapUpdatedSubject = new Subject<void>();

        gameMapServiceSpy = jasmine.createSpyObj('GameMapService', ['getAllGameMaps', 'deleteGameMap', 'updateVisibility'], {
            gameMapUpdated$: gameMapUpdatedSubject,
        });
        navigationServiceSpy = jasmine.createSpyObj('NavigationService', ['goHome', 'goToEdit', 'goToCreate']);
        notificationServiceSpy = jasmine.createSpyObj('NotificationService', ['show']);

        const socketServiceSpy = jasmine.createSpyObj('SocketService', [], {
            onReloadRequested$: reloadSubject.asObservable(),
        });

        TestBed.configureTestingModule({
            providers: [
                AdminPageComponent,
                { provide: DestroyRef, useValue: jasmine.createSpyObj('DestroyRef', ['onDestroy']) },
                { provide: GameMapService, useValue: gameMapServiceSpy },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: SocketService, useValue: socketServiceSpy },
                { provide: NotificationService, useValue: notificationServiceSpy },
            ],
        });
        component = TestBed.inject(AdminPageComponent);
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('ngOnInit', () => {
        it('should load games and populate the games array on initialization', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));

            component.ngOnInit();

            expect(gameMapServiceSpy.getAllGameMaps).toHaveBeenCalled();
            expect(component['games']()).toEqual(mockGames);
        });

        it('should set games to empty array when service returns empty list', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of([]));

            component.ngOnInit();

            expect(component['games']()).toEqual([]);
        });

        it('should subscribe to socket reload requests and refresh games', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));

            component.ngOnInit();
            gameMapUpdatedSubject.next();

            expect(gameMapServiceSpy.getAllGameMaps).toHaveBeenCalledTimes(2);
        });

        it('should show popup and redirect home on socket reload error', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValues(
                of(mockGames),
                throwError(() => new Error('socket error')),
            );

            component.ngOnInit();
            gameMapUpdatedSubject.next();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });

        it('should show popup and redirect home on initial load error', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(throwError(() => new Error('load error')));

            component.ngOnInit();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });
    });

    describe('handleDeleteAction', () => {
        beforeEach(() => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));
            component.ngOnInit();
        });

        it('should set pendingDeleteId when delete is requested', () => {
            component['handleDeleteAction']({ selectedAction: DeleteAction.Request, id: '1' });

            expect(component['pendingDeleteId']()).toBe('1');
        });

        it('should clear pendingDeleteId when cancel is requested', () => {
            component['handleDeleteAction']({ selectedAction: DeleteAction.Request, id: '1' });
            component['handleDeleteAction']({ selectedAction: DeleteAction.Cancel, id: '1' });

            expect(component['pendingDeleteId']()).toBe('');
        });

        it('should call deleteGameMap and clear pendingDeleteId when confirm is requested', () => {
            gameMapServiceSpy.deleteGameMap.and.returnValue(of(void 0));
            component['handleDeleteAction']({ selectedAction: DeleteAction.Request, id: '1' });

            component['handleDeleteAction']({ selectedAction: DeleteAction.Confirm, id: '1' });

            expect(gameMapServiceSpy.deleteGameMap).toHaveBeenCalledWith('1');
            expect(component['pendingDeleteId']()).toBe('');
        });

        it('should show popup on 404 error when confirming delete of already-deleted game', () => {
            const error = { status: HttpStatusCode.NotFound };
            gameMapServiceSpy.deleteGameMap.and.returnValue(throwError(() => error));

            component['handleDeleteAction']({ selectedAction: DeleteAction.Confirm, id: '1' });

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            expect(gameMapServiceSpy.getAllGameMaps).toHaveBeenCalled();
        });
    });

    describe('toggleVisibility', () => {
        beforeEach(() => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));
            component.ngOnInit();
        });

        it('should call updateVisibility with toggled value for visible game', () => {
            gameMapServiceSpy.updateVisibility.and.returnValue(of(void 0));

            component['toggleVisibility'](mockGames[0]);

            expect(gameMapServiceSpy.updateVisibility).toHaveBeenCalledWith('1', false);
        });

        it('should call updateVisibility with toggled value for hidden game', () => {
            gameMapServiceSpy.updateVisibility.and.returnValue(of(void 0));

            component['toggleVisibility'](mockGames[1]);

            expect(gameMapServiceSpy.updateVisibility).toHaveBeenCalledWith('2', true);
        });
    });

    describe('handleAlreadyDeletedMap via socket reload', () => {
        it('should alert and clear pendingDeleteId when pending delete game is already deleted on reload', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));
            component.ngOnInit();

            component['handleDeleteAction']({ selectedAction: DeleteAction.Request, id: '1' });

            gameMapServiceSpy.getAllGameMaps.and.returnValue(of([mockGames[1]]));
            gameMapUpdatedSubject.next();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            expect(component['pendingDeleteId']()).toBe('');
        });

        it('should not alert if pending delete game still exists on reload', () => {
            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));
            component.ngOnInit();

            component['handleDeleteAction']({ selectedAction: DeleteAction.Request, id: '1' });
            notificationServiceSpy.show.calls.reset();

            gameMapServiceSpy.getAllGameMaps.and.returnValue(of(mockGames));
            gameMapUpdatedSubject.next();

            expect(notificationServiceSpy.show).not.toHaveBeenCalled();
            expect(component['pendingDeleteId']()).toBe('1');
        });
    });

    describe('modal', () => {
        it('should open and close the create modal', () => {
            expect(component['showCreateModal']()).toBeFalse();

            component['navbarButtons'][0].action();
            expect(component['showCreateModal']()).toBeTrue();

            component['closeCreateModal']();
            expect(component['showCreateModal']()).toBeFalse();
        });
    });

    describe('navigation', () => {
        it('should navigate to create with selected type and size and close modal', () => {
            const mockSelection = {
                type: GameType.Classic,
                size: MapSize.Size15X15,
            };

            component['confirmCreate'](mockSelection);

            expect(navigationServiceSpy.goToCreate).toHaveBeenCalledWith(mockSelection.type, mockSelection.size);
            expect(component['showCreateModal']()).toBeFalse();
        });

        it('should navigate to edit game', () => {
            component['editGame']('test-id');

            expect(navigationServiceSpy.goToEdit).toHaveBeenCalledWith('test-id');
        });

        it('should navigate home via goToHome', () => {
            component['goToHome']();

            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });
    });
});
