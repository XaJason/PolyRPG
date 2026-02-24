/**
 * LobbyService Unit Tests
 *
 * TEST STRATEGY:
 * This file tests the LobbyService which manages lobby state (current game info).
 * It covers lobby initialization, clearing, and state exposure via getters and observable.
 *
 * Validation category: Client-side service logic
 *
 * Elements tested:
 * 1. Service initialization
 * 2. initialize() – setting current lobby from GameInfo
 * 3. clearLobby() – clearing current lobby
 * 4. isInLobby() – state derived from current lobby
 * 5. getCurrentLobby() – exposing current lobby
 * 6. getCurrentGameId() – convenience for current lobby id
 * 7. updateLobby() – updating lobby from server push
 * 8. currentLobby$ – observable emission on set/clear
 *
 * Mocking approach:
 * - No external service dependencies; LobbyService is tested in isolation.
 * - GameInfo is provided as test data (inline mock).
 *
 * Edge cases tested:
 * - Initial state (no lobby)
 * - Clearing when already empty (idempotent)
 * - Observable emits on initialize and clearLobby
 *
 */

import { TestBed } from '@angular/core/testing';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { GameInfo } from '@common/interface/game.interface';
import { LobbyService } from './lobby.service';

describe('LobbyService', () => {
    let service: LobbyService;

    const mockGameInfo: GameInfo = {
        id: 'lobby-123',
        isStarted: false,
        players: [],
        maxPlayers: 6,
        minPlayers: 2,
        gameMap: GameMapTestHelper.mockGameMap,
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [LobbyService],
        });

        service = TestBed.inject(LobbyService);
    });

    describe('Service Creation', () => {
        it('should be created', () => {
            expect(service).toBeTruthy();
        });

        it('should not be in a lobby by default', () => {
            expect(service.isInLobby()).toBeFalse();
        });

        it('should have null current lobby by default', () => {
            expect(service.getCurrentLobby()).toBeNull();
        });
    });

    describe('initialize()', () => {
        it('should set current lobby when initialized with GameInfo', () => {
            service.initialize(mockGameInfo);

            expect(service.isInLobby()).toBeTrue();
            expect(service.getCurrentLobby()).toEqual(mockGameInfo);
        });

        it('should overwrite existing lobby when initialize is called again', () => {
            const otherLobby: GameInfo = { ...mockGameInfo, id: 'lobby-456' };
            service.initialize(mockGameInfo);
            service.initialize(otherLobby);

            expect(service.getCurrentLobby()).toEqual(otherLobby);
        });
    });

    describe('clearLobby()', () => {
        it('should clear current lobby', () => {
            service.initialize(mockGameInfo);
            service.clearLobby();

            expect(service.isInLobby()).toBeFalse();
            expect(service.getCurrentLobby()).toBeNull();
        });

        it('should be idempotent when lobby is already empty', () => {
            service.clearLobby();
            service.clearLobby();

            expect(service.getCurrentLobby()).toBeNull();
        });
    });

    describe('isInLobby()', () => {
        it('should return false when no lobby is set', () => {
            expect(service.isInLobby()).toBeFalse();
        });

        it('should return true when lobby is set', () => {
            service.initialize(mockGameInfo);
            expect(service.isInLobby()).toBeTrue();
        });

        it('should return false after clearLobby', () => {
            service.initialize(mockGameInfo);
            service.clearLobby();
            expect(service.isInLobby()).toBeFalse();
        });
    });

    describe('getCurrentLobby()', () => {
        it('should return null when no lobby', () => {
            expect(service.getCurrentLobby()).toBeNull();
        });

        it('should return the same reference as passed to initialize', () => {
            service.initialize(mockGameInfo);
            expect(service.getCurrentLobby()).toBe(mockGameInfo);
        });
    });

    describe('getCurrentGameId()', () => {
        it('should return null when no lobby', () => {
            expect(service.getCurrentGameId()).toBeNull();
        });

        it('should return lobby id when lobby is set', () => {
            service.initialize(mockGameInfo);
            expect(service.getCurrentGameId()).toBe('lobby-123');
        });

        it('should return null after clearLobby', () => {
            service.initialize(mockGameInfo);
            service.clearLobby();
            expect(service.getCurrentGameId()).toBeNull();
        });
    });

    describe('updateLobby()', () => {
        it('should replace current lobby with updated GameInfo', () => {
            service.initialize(mockGameInfo);
            const updated: GameInfo = { ...mockGameInfo, isStarted: true, id: 'lobby-123' };
            service.updateLobby(updated);

            expect(service.getCurrentLobby()).toEqual(updated);
            expect(service.getCurrentGameId()).toBe('lobby-123');
        });

        it('should emit updated lobby on currentLobby$', (done) => {
            service.initialize(mockGameInfo);
            const updated: GameInfo = { ...mockGameInfo, isStarted: true };
            service.updateLobby(updated);
            service.currentLobby$.subscribe((lobby) => {
                expect(lobby?.isStarted).toBeTrue();
                done();
            });
        });
    });

    describe('currentLobby$', () => {
        it('should emit null initially', (done) => {
            service.currentLobby$.subscribe((lobby) => {
                expect(lobby).toBeNull();
                done();
            });
        });

        it('should emit lobby after initialize', (done) => {
            service.initialize(mockGameInfo);
            service.currentLobby$.subscribe((lobby) => {
                expect(lobby).toEqual(mockGameInfo);
                done();
            });
        });

        it('should emit null after clearLobby', (done) => {
            service.initialize(mockGameInfo);
            service.clearLobby();
            service.currentLobby$.subscribe((lobby) => {
                expect(lobby).toBeNull();
                done();
            });
        });
    });
});
