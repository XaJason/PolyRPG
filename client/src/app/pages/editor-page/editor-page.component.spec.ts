/**
 * AI-generated: Test structure and cases generated with AI assistance, reviewed and validated.
 *
 * TEST STRATEGY
 *
 * Validation category: Component ↔ Service interaction
 *
 * This file tests the editor page component that manages game creation and modification.
 *
 * Edge cases tested:
 * - Empty server error response: Tested because server may return error without message,
 *   component must display "unknown error" rather than crash
 * - Multiple validation error messages: Tested because server can return multiple errors
 *   simultaneously (invalid name + missing description + insufficient terrain ratio)
 * - Navigation without save: Tested to ensure no data is persisted if user leaves
 *   the page without clicking save
 * - 404 error (game deleted during editing): Tested because another admin can delete the game
 */

import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { NotificationService } from '@app/services/notification/notification.service';
import { EditorService } from '@app/services/editor/editor.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { of, throwError } from 'rxjs';
import { EditorPageComponent } from './editor-page.component';

describe('EditorPageComponent', () => {
    let component: EditorPageComponent;
    let editorServiceSpy: jasmine.SpyObj<EditorService>;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let notificationServiceSpy: jasmine.SpyObj<NotificationService>;

    const mockGameMap = {
        id: 'test-id-123',
        name: 'Test Map',
        description: 'Test Description',
        tiles: [],
        mapSize: MapSize.Size10X10,
        gameType: GameType.Classic,
        isVisible: false,
    };

    beforeEach(() => {
        editorServiceSpy = jasmine.createSpyObj('EditorService', [
            'initialize',
            'saveMap',
            'isInputValid',
            'isCreatingNewMap',
            'updateFields',
            'reinitializeMap',
            'getGameMap',
        ]);

        editorServiceSpy.getGameMap.and.returnValue(mockGameMap);
        editorServiceSpy.isCreatingNewMap.and.returnValue(false);
        editorServiceSpy.reinitializeMap.and.returnValue(['Initial Name', 'Initial Description']);

        navigationServiceSpy = jasmine.createSpyObj('NavigationService', ['goToAdmin']);
        notificationServiceSpy = jasmine.createSpyObj('NotificationService', ['show', 'dismissAll']);

        TestBed.configureTestingModule({
            providers: [
                EditorPageComponent,
                { provide: EditorService, useValue: editorServiceSpy },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: NotificationService, useValue: notificationServiceSpy },
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { data: { editorData: mockGameMap } } },
                },
            ],
        });

        component = TestBed.inject(EditorPageComponent);

        // Override the viewChild.required signal with a mock since there is no template
        const mockTileArea = { createMapPreviewFile: jasmine.createSpy('createMapPreviewFile').and.returnValue(Promise.resolve(new File(['abc'], 'preview.png'))) };
        Object.defineProperty(component, 'tileArea', { value: signal(mockTileArea) });
    });

    describe('Component Creation', () => {
        it('should create', () => {
            expect(component).toBeTruthy();
        });

        it('should initialize editor service with route data on ngOnInit', () => {
            component.ngOnInit();

            expect(editorServiceSpy.initialize).toHaveBeenCalledWith(mockGameMap);
            expect(editorServiceSpy.getGameMap).toHaveBeenCalled();
        });
    });

    describe('Navigation Without Save', () => {
        it('should NOT call saveMap when navigating away via goToAdmin', () => {
            component.ngOnInit();

            component['goToAdmin']();

            expect(editorServiceSpy.saveMap).not.toHaveBeenCalled();
            expect(navigationServiceSpy.goToAdmin).toHaveBeenCalled();
        });

        it('should navigate to admin without triggering any save operation', () => {
            component.ngOnInit();

            component['goToAdmin']();

            expect(navigationServiceSpy.goToAdmin).toHaveBeenCalledTimes(1);
            expect(editorServiceSpy.saveMap).not.toHaveBeenCalled();
        });
    });

    describe('Redirect After Successful Save', () => {
        it('should redirect to admin after successful save', async () => {
            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(of({ previewUrl: 'url', previewVersion: '1', previewFormat: 'image/png' as any }));

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(navigationServiceSpy.goToAdmin).toHaveBeenCalled();
        });

        it('should show success popup before redirecting', async () => {
            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(of({ previewUrl: 'url', previewVersion: '1', previewFormat: 'image/png' as any }));

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            expect(navigationServiceSpy.goToAdmin).toHaveBeenCalled();
        });

        it('should NOT redirect when save fails', async () => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Internal, message: 'Server error' },
                status: 500,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(navigationServiceSpy.goToAdmin).not.toHaveBeenCalled();
        });
    });

    describe('Error Message Display', () => {
        it('should display multiple validation error messages from server', async () => {
            const errorMessages = ['Name must be unique', 'Description is required', 'Not enough terrain'];
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Validation, messages: errorMessages },
                status: 400,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            const notification = notificationServiceSpy.show.calls.mostRecent().args[0];
            expect(notification.description).toContain('Name must be unique');
            expect(notification.description).toContain('Description is required');
            expect(notification.description).toContain('Not enough terrain');
        });

        it('should display single error message from server', async () => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Conflict, message: 'Name already exists' },
                status: 409,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            const notification = notificationServiceSpy.show.calls.mostRecent().args[0];
            expect(notification.description).toContain('Name already exists');
        });

        it('should display unknown error for empty error response', async () => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Internal },
                status: 500,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            const notification = notificationServiceSpy.show.calls.mostRecent().args[0];
            expect(notification.description).toContain('unknown error');
        });

        it('should display error for NotFound response', async () => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.NotFound, message: 'Level not found' },
                status: 404,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            const notification = notificationServiceSpy.show.calls.mostRecent().args[0];
            expect(notification.description).toContain('Level not found');
        });
    });

    describe('Save Validation Flow', () => {
        it('should show invalid input message when name/description empty', async () => {
            editorServiceSpy.isInputValid.and.returnValue(false);

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(notificationServiceSpy.show).toHaveBeenCalled();
            expect(editorServiceSpy.saveMap).not.toHaveBeenCalled();
        });

        it('should dismiss previous popup before save attempt', async () => {
            editorServiceSpy.isInputValid.and.returnValue(false);

            component.ngOnInit();
            await component['onSaveClicked']();

            expect(notificationServiceSpy.dismissAll).toHaveBeenCalled();
        });

        it('should trim inputs before validation', async () => {
            editorServiceSpy.isInputValid.and.returnValue(false);

            component.ngOnInit();
            component['mapNameInput'].set('  test  ');
            component['mapDescriptionInput'].set('  desc  ');
            await component['onSaveClicked']();

            expect(component['mapNameInput']()).toBe('test');
            expect(component['mapDescriptionInput']()).toBe('desc');
        });
    });

    describe('Reinitialize Functionality', () => {
        it('should call reinitializeMap on service when reinitialize clicked', () => {
            component.ngOnInit();

            component['onReinitializeClicked']();

            expect(editorServiceSpy.reinitializeMap).toHaveBeenCalled();
        });
    });
});
