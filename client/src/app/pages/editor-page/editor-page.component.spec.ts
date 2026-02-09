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
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { EditorService } from '@app/services/editor.service';
import { NavigationService } from '@app/services/navigation.service';
import { PopupMessageService } from '@app/services/popup-message.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { of, throwError } from 'rxjs';
import { EditorPageComponent } from './editor-page.component';

describe('EditorPageComponent', () => {
    let component: EditorPageComponent;
    let fixture: ComponentFixture<EditorPageComponent>;
    let editorServiceSpy: jasmine.SpyObj<EditorService>;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let popupMessageServiceSpy: jasmine.SpyObj<PopupMessageService>;

    const mockGameMap = {
        id: 'test-id-123',
        name: 'Test Map',
        description: 'Test Description',
        tiles: [],
        mapSize: MapSize.Size10X10,
        gameType: GameType.Classic,
        isVisible: false,
    };

    const mockToolBox = {
        getTerrainToolActive: jasmine.createSpy('getTerrainToolActive').and.returnValue(signal(false)),
        getObjectToolActive: jasmine.createSpy('getObjectToolActive').and.returnValue(signal(false)),
        getObjectToolRemainingCount: jasmine.createSpy('getObjectToolRemainingCount').and.returnValue(signal(0)),
        setActiveTerrainTool: jasmine.createSpy('setActiveTerrainTool'),
        setActiveObjectTool: jasmine.createSpy('setActiveObjectTool'),
    } as unknown as ToolBox;

    beforeEach(async () => {
        editorServiceSpy = jasmine.createSpyObj('EditorService', [
            'initialize',
            'saveMap',
            'sanitizeInput',
            'isInputValid',
            'updateFields',
            'reinitializeMap',
            'getGameMap',
            'getTerrainTiles',
            'getObjectTiles',
            'getToolBox',
        ]);

        editorServiceSpy.getGameMap.and.returnValue(mockGameMap);
        editorServiceSpy.getTerrainTiles.and.returnValue([]);
        editorServiceSpy.getObjectTiles.and.returnValue([]);
        editorServiceSpy.getToolBox.and.returnValue(mockToolBox);
        editorServiceSpy.sanitizeInput.and.callFake((s: string) => s.trim());
        editorServiceSpy.reinitializeMap.and.returnValue(['Initial Name', 'Initial Description']);

        navigationServiceSpy = jasmine.createSpyObj('NavigationService', ['goToAdmin']);
        popupMessageServiceSpy = jasmine.createSpyObj('PopupMessageService', ['showPopup', 'dismissPopup']);

        await TestBed.configureTestingModule({
            imports: [EditorPageComponent],
            providers: [
                { provide: EditorService, useValue: editorServiceSpy },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: PopupMessageService, useValue: popupMessageServiceSpy },
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { data: { editorData: mockGameMap } } },
                },
            ],
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(EditorPageComponent);
        component = fixture.componentInstance;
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
        it('should redirect to admin after successful save', fakeAsync(() => {
            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(of({ title: 'Success', body: 'Map saved' }));

            component.ngOnInit();
            component['onSaveClicked']();
            tick();

            expect(navigationServiceSpy.goToAdmin).toHaveBeenCalled();
        }));

        it('should show success popup before redirecting', fakeAsync(() => {
            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(of({ title: 'Success', body: 'Map saved' }));

            component.ngOnInit();
            component['onSaveClicked']();
            tick();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            expect(navigationServiceSpy.goToAdmin).toHaveBeenCalled();
        }));

        it('should NOT redirect when save fails', fakeAsync(() => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Internal, message: 'Server error' },
                status: 500,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            component['onSaveClicked']();
            tick();

            expect(navigationServiceSpy.goToAdmin).not.toHaveBeenCalled();
        }));
    });

    describe('Error Message Display', () => {
        it('should display multiple validation error messages from server', fakeAsync(() => {
            const errorMessages = ['Le nom doit être unique', 'La description est requise', 'Pas assez de terrain'];
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Validation, messages: errorMessages },
                status: 400,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            component['onSaveClicked']();
            tick();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            const popupMessage = popupMessageServiceSpy.showPopup.calls.mostRecent().args[0];
            expect(popupMessage).toContain('Le nom doit être unique');
            expect(popupMessage).toContain('La description est requise');
            expect(popupMessage).toContain('Pas assez de terrain');
        }));

        it('should display single error message from server', fakeAsync(() => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Conflict, message: 'Le nom existe déjà' },
                status: 409,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            component['onSaveClicked']();
            tick();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            const popupMessage = popupMessageServiceSpy.showPopup.calls.mostRecent().args[0];
            expect(popupMessage).toContain('Le nom existe déjà');
        }));

        it('should display unknown error for empty error response', fakeAsync(() => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.Internal },
                status: 500,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            component['onSaveClicked']();
            tick();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            const popupMessage = popupMessageServiceSpy.showPopup.calls.mostRecent().args[0];
            expect(popupMessage).toContain('inconnue');
        }));

        it('should display error for NotFound response', fakeAsync(() => {
            const errorResponse = new HttpErrorResponse({
                error: { type: ErrorType.NotFound, message: 'Niveau non trouvé' },
                status: 404,
            });

            editorServiceSpy.isInputValid.and.returnValue(true);
            editorServiceSpy.saveMap.and.returnValue(throwError(() => errorResponse));

            component.ngOnInit();
            component['onSaveClicked']();
            tick();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            const popupMessage = popupMessageServiceSpy.showPopup.calls.mostRecent().args[0];
            expect(popupMessage).toContain('Niveau non trouvé');
        }));
    });

    describe('Save Validation Flow', () => {
        it('should show invalid input message when name/description empty', () => {
            editorServiceSpy.isInputValid.and.returnValue(false);

            component.ngOnInit();
            component['onSaveClicked']();

            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalled();
            expect(editorServiceSpy.saveMap).not.toHaveBeenCalled();
        });

        it('should dismiss previous popup before save attempt', () => {
            editorServiceSpy.isInputValid.and.returnValue(false);

            component.ngOnInit();
            component['onSaveClicked']();

            expect(popupMessageServiceSpy.dismissPopup).toHaveBeenCalled();
        });

        it('should sanitize inputs before validation', () => {
            editorServiceSpy.isInputValid.and.returnValue(false);

            component.ngOnInit();
            component['onSaveClicked']();

            expect(editorServiceSpy.sanitizeInput).toHaveBeenCalled();
        });
    });

    describe('Reinitialize Functionality', () => {
        it('should call reinitializeMap on service when reinitialize clicked', () => {
            component.ngOnInit();

            component['onReinitializeClicked']();

            expect(editorServiceSpy.reinitializeMap).toHaveBeenCalled();
        });
    });

    describe('Tool Interaction', () => {
        it('should get terrain tiles from service', () => {
            const tiles = component['terrainTiles'];

            expect(editorServiceSpy.getTerrainTiles).toHaveBeenCalled();
            expect(tiles).toEqual([]);
        });

        it('should get object tiles from service', () => {
            const tiles = component['objectTiles'];

            expect(editorServiceSpy.getObjectTiles).toHaveBeenCalled();
            expect(tiles).toEqual([]);
        });
    });
});
