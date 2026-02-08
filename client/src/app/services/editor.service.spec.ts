/**
 * EditorService Unit Tests
 *
 * TEST STRATEGY:
 * This file tests the EditorService which manages game map editing logic.
 * It covers the "Game Registration and Management" feature (Sprint 1).
 *
 * Validation category: Client-side service logic (Service de logique côté site web)
 *
 * Elements tested:
 * 1. Service initialization with existing map vs new map
 * 2. Input validation (name and description)
 * 3. Saving a new map (creation)
 * 4. Saving an existing map (modification)
 * 5. Map reinitialization
 * 6. creatingNewMap state management
 *
 * Mocking approach:
 * - GameMapService: Mocked to simulate HTTP calls (Spy)
 * - ToolBox: Mocked to isolate service logic (Stub)
 * - sessionStorage: Replaced with mock Storage object for browser-agnostic testing
 *
 * Edge cases tested:
 * - Empty name (validation failure)
 * - Empty description (validation failure)
 * - Save error handling (HTTP failure propagation)
 * - Empty sessionStorage (reinitialization fallback)
 *
 * AI Usage Declaration:
 * The unit test structure, mock configuration (SpyObj), and test implementation for input validation,
 * state management (creation vs modification), and map saving were generated with the assistance of AI.
 */

import { TestBed } from '@angular/core/testing';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { GameMapCreationResponse } from '@common/interface/game-map.interface';
import { Message } from '@common/interface/message.interface';
import { of, throwError } from 'rxjs';
import { EditorService } from './editor.service';
import { GameMapService } from './game-map.service';

describe('EditorService', () => {
    let service: EditorService;
    let gameMapServiceSpy: jasmine.SpyObj<GameMapService>;

    // Mock sessionStorage - must be defined before beforeEach
    let mockSessionStorage: jasmine.SpyObj<Storage>;
    let originalSessionStorage: Storage;

    beforeEach(() => {
        gameMapServiceSpy = jasmine.createSpyObj('GameMapService', ['createGameMap', 'updateGameMap', 'updateGameMapPreview']);

        // Create a mock sessionStorage object with spy methods (browser-agnostic)
        const storage: { [key: string]: string } = {};
        mockSessionStorage = jasmine.createSpyObj('sessionStorage', ['getItem', 'setItem', 'removeItem', 'clear']);
        mockSessionStorage.getItem.and.callFake((key: string) => storage[key] ?? null);
        mockSessionStorage.setItem.and.callFake((key: string, value: string) => {
            storage[key] = value;
        });
        mockSessionStorage.removeItem.and.callFake((key: string) => {
            delete storage[key];
        });
        mockSessionStorage.clear.and.callFake(() => {
            Object.keys(storage).forEach((key) => delete storage[key]);
        });

        // Replace the real sessionStorage with our mock
        originalSessionStorage = window.sessionStorage;
        Object.defineProperty(window, 'sessionStorage', {
            value: mockSessionStorage,
            writable: true,
            configurable: true,
        });

        TestBed.configureTestingModule({
            providers: [EditorService, { provide: GameMapService, useValue: gameMapServiceSpy }],
        });

        service = TestBed.inject(EditorService);
    });

    afterEach(() => {
        Object.defineProperty(window, 'sessionStorage', {
            value: originalSessionStorage,
            writable: true,
            configurable: true,
        });
    });

    describe('Service Creation', () => {
        it('should be created', () => {
            expect(service).toBeTruthy();
        });

        it('should have creatingNewMap set to false by default', () => {
            expect(service.isCreatingNewMap()).toBeFalse();
        });
    });

    describe('initialize()', () => {
        /**
         * Test: Loading an existing map for modification
         * Reason: Verifies the system correctly loads an existing map
         * to allow modification (criteria: "modify a game from the list")
         */
        it('should initialize with existing map data when creatingNewMap is false', () => {
            service.setCreatingNewMap(false);
            service.initialize(GameMapTestHelper.mockGameMap);

            const result = service.getGameMap();
            expect(result.id).toBe(GameMapTestHelper.mockGameMap.id);
            expect(result.name).toBe(GameMapTestHelper.mockGameMap.name);
            expect(result.description).toBe(GameMapTestHelper.mockGameMap.description);
        });

        /**
         * Test: Creating a new map
         * Reason: Verifies the system correctly initializes a new map
         * with default values (criteria: "game registration")
         */
        it('should initialize a new map with empty id when creatingNewMap is true', () => {
            service.setCreatingNewMap(true);
            service.initialize(GameMapTestHelper.mockGameMap);

            const result = service.getGameMap();
            expect(result.id).toBe('');
            expect(result.name).toBe('');
            expect(result.description).toBe('');
        });

        /**
         * Test: Session Storage Persistence
         * Reason: Ensures the initial map state is saved to allow for reverting changes (reinitialization).
         */
        it('should save initial map to sessionStorage for future reinitialization', () => {
            service.initialize(GameMapTestHelper.mockGameMap);

            expect(mockSessionStorage.setItem).toHaveBeenCalledWith('initialMap', jasmine.any(String));
        });
    });

    describe('isInputValid()', () => {
        /**
         * EDGE CASE: Empty name
         * Reason: A valid game must have a unique name and a description.
         * Testing empty name to ensure validation fails correctly.
         */
        it('should return false when name is empty', () => {
            service.initialize({ ...GameMapTestHelper.mockGameMap, name: '', description: 'Valid' });
            expect(service.isInputValid()).toBeFalse();
        });

        /**
         * EDGE CASE: Empty description
         * Reason: A valid game must have a unique name and a description.
         * Testing empty description to ensure validation fails correctly.
         */
        it('should return false when description is empty', () => {
            service.initialize({ ...GameMapTestHelper.mockGameMap, name: 'Valid', description: '' });
            expect(service.isInputValid()).toBeFalse();
        });

        /**
         * Test: Valid Input Acceptance
         * Reason: Verifies that valid name and description combinations pass validation.
         */
        it('should return true when both name and description are present', () => {
            service.initialize(GameMapTestHelper.mockGameMap);
            expect(service.isInputValid()).toBeTrue();
        });
    });

    describe('sanitizeInput()', () => {
        /**
         * Test: Input Sanitization
         * Reason: Prevents validation errors caused by accidental whitespace.
         */
        it('should trim leading and trailing whitespace', () => {
            expect(service.sanitizeInput('  test  ')).toBe('test');
        });

        it('should return empty string when input is only whitespace', () => {
            expect(service.sanitizeInput('   ')).toBe('');
        });

        it('should preserve internal spaces', () => {
            expect(service.sanitizeInput('  hello world  ')).toBe('hello world');
        });
    });

    describe('updateFields()', () => {
        /**
         * Test: Map Field Updates
         * Reason: Verifies that the service correctly updates the local map state.
         */
        it('should update map name and description', () => {
            service.initialize(GameMapTestHelper.mockEmptyGameMap);
            service.updateFields('New Name', 'New Description');

            const result = service.getGameMap();
            expect(result.name).toBe('New Name');
            expect(result.description).toBe('New Description');
        });
    });

    describe('saveMap()', () => {
        const mockPreviewImage = 'data:image/png;base64,test';
        const mockMessage: Message = { title: 'Success', body: 'Map saved' };
        const mockCreationResponse: GameMapCreationResponse = { id: 'new-id-456' };

        /**
         * Test: Saving a new map
         * Reason: Verifies the system correctly creates a new map
         * and generates a preview image (criteria: "generate preview image")
         */
        it('should create new map when creatingNewMap is true', (done) => {
            gameMapServiceSpy.createGameMap.and.returnValue(of(mockCreationResponse));
            gameMapServiceSpy.updateGameMapPreview.and.returnValue(of(mockMessage));

            service.setCreatingNewMap(true);
            service.initialize(GameMapTestHelper.mockEmptyGameMap);

            service.saveMap(mockPreviewImage).subscribe({
                next: (result) => {
                    expect(gameMapServiceSpy.createGameMap).toHaveBeenCalled();
                    expect(gameMapServiceSpy.updateGameMapPreview).toHaveBeenCalledWith('new-id-456', mockPreviewImage);
                    expect(result).toEqual(mockMessage);
                    done();
                },
                error: done.fail,
            });
        });

        /**
         * Test: Modifying an existing map
         * Reason: Verifies the system correctly overwrites an existing map
         * (criteria: "overwrite modified game with new version")
         */
        it('should update existing map when creatingNewMap is false', (done) => {
            gameMapServiceSpy.updateGameMap.and.returnValue(of(mockMessage));
            gameMapServiceSpy.updateGameMapPreview.and.returnValue(of(mockMessage));

            service.setCreatingNewMap(false);
            service.initialize(GameMapTestHelper.mockGameMap);

            service.saveMap(mockPreviewImage).subscribe({
                next: (result) => {
                    expect(gameMapServiceSpy.updateGameMap).toHaveBeenCalled();
                    expect(gameMapServiceSpy.updateGameMapPreview).toHaveBeenCalledWith(GameMapTestHelper.mockGameMap.id, mockPreviewImage);
                    expect(result).toEqual(mockMessage);
                    done();
                },
                error: done.fail,
            });
        });

        /**
         * EDGE CASE: Creation error
         * Reason: Testing error handling to ensure the system
         * notifies user of invalid game (criteria: "notify user")
         */
        it('should propagate error when creation fails', (done) => {
            const mockError = new Error('Creation failed');
            gameMapServiceSpy.createGameMap.and.returnValue(throwError(() => mockError));

            service.setCreatingNewMap(true);
            service.initialize(GameMapTestHelper.mockEmptyGameMap);

            service.saveMap(mockPreviewImage).subscribe({
                next: () => done.fail('Should have errored'),
                error: (err) => {
                    expect(err).toEqual(mockError);
                    done();
                },
            });
        });

        /**
         * EDGE CASE: Update error
         * Reason: Testing error handling for map modification
         */
        it('should propagate error when update fails with a generic error', (done) => {
            const mockError = {
                error: { type: 'OTHER_ERROR' },
            };

            gameMapServiceSpy.updateGameMap.and.returnValue(throwError(() => mockError));

            service.setCreatingNewMap(false);
            service.initialize(GameMapTestHelper.mockGameMap);

            service.saveMap(mockPreviewImage).subscribe({
                next: () => done.fail('Should have errored'),
                error: (err) => {
                    expect(err).toEqual(mockError);
                    done();
                },
            });
        });

        /**
         * EDGE CASE: Resilience on NotFound error
         * Reason: Ensuring the service falls back to
         * creation if the map being updated no longer exists
         */
        it('should call createGameMap when update fails with NotFound error', (done) => {
            const notFoundError = {
                error: { type: ErrorType.NotFound },
            };

            const setCreatingNewMapSpy = spyOn(service, 'setCreatingNewMap').and.callThrough();

            gameMapServiceSpy.updateGameMap.and.returnValue(throwError(() => notFoundError));
            gameMapServiceSpy.createGameMap.and.returnValue(of(mockCreationResponse));
            gameMapServiceSpy.updateGameMapPreview.and.returnValue(of(mockMessage));

            service.setCreatingNewMap(false);
            service.initialize(GameMapTestHelper.mockGameMap);

            service.saveMap(mockPreviewImage).subscribe({
                next: (result) => {
                    expect(setCreatingNewMapSpy).toHaveBeenCalledWith(true);
                    expect(gameMapServiceSpy.updateGameMap).toHaveBeenCalled();
                    expect(gameMapServiceSpy.createGameMap).toHaveBeenCalled();
                    expect(service.isCreatingNewMap()).toBeFalse();
                    expect(result).toEqual(mockMessage);
                    done();
                },
                error: (err) => done.fail('Should have recovered but failed with: ' + JSON.stringify(err)),
            });
        });

        /**
         * Test: State Transition on Save
         * Reason: After a successful creation, the editor should switch to modification mode
         * to prevent duplicate creations on subsequent saves.
         */
        it('should set creatingNewMap to false after successful creation', (done) => {
            gameMapServiceSpy.createGameMap.and.returnValue(of(mockCreationResponse));
            gameMapServiceSpy.updateGameMapPreview.and.returnValue(of(mockMessage));

            service.setCreatingNewMap(true);
            service.initialize(GameMapTestHelper.mockEmptyGameMap);

            service.saveMap(mockPreviewImage).subscribe({
                next: () => {
                    expect(service.isCreatingNewMap()).toBeFalse();
                    done();
                },
                error: done.fail,
            });
        });
    });

    describe('reinitializeMap()', () => {
        /**
         * Test: Map reinitialization
         * Reason: If user leaves edit view without saving,
         * modifications should not be applied.
         * This test verifies reinitializeMap restores initial state.
         */
        it('should restore map from sessionStorage', () => {
            const storedMap = JSON.stringify(GameMapTestHelper.mockGameMap);
            mockSessionStorage.getItem.and.returnValue(storedMap);

            const [name, description] = service.reinitializeMap();

            expect(mockSessionStorage.getItem).toHaveBeenCalledWith('initialMap');
            expect(name).toBe('Test Map');
            expect(description).toBe('A test map description');
        });

        /**
         * EDGE CASE: Empty sessionStorage
         * Reason: Testing behavior when no map is stored
         */
        it('should keep current map if sessionStorage is empty', () => {
            mockSessionStorage.getItem.and.returnValue(null);
            service.initialize(GameMapTestHelper.mockGameMap);

            const [name, description] = service.reinitializeMap();

            expect(name).toBe('Test Map');
            expect(description).toBe('A test map description');
        });
    });

    describe('setCreatingNewMap() / isCreatingNewMap()', () => {
        /**
         * Test: Creation Mode Flag Management
         * Reason: Verifies the getters and setters for the editing state flag.
         */
        it('should allow changing creatingNewMap state', () => {
            expect(service.isCreatingNewMap()).toBeFalse();

            service.setCreatingNewMap(true);
            expect(service.isCreatingNewMap()).toBeTrue();

            service.setCreatingNewMap(false);
            expect(service.isCreatingNewMap()).toBeFalse();
        });
    });

    describe('Getters', () => {
        /**
         * Test: Accessor Validation
         * Reason: Ensures public getters expose the correct internal state or helper objects.
         */
        it('getTerrainTiles() should return terrain tiles', () => {
            const tiles = service.getTerrainTiles();
            expect(tiles.length).toBe(GameMapTestHelper.expectedTerrainTilesCount);
            expect(tiles[0].type).toBe(MapTerrainType.Ground);
        });

        it('getToolBox() should return toolbox instance', () => {
            expect(service.getToolBox()).toBeTruthy();
        });
    });
});
