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
 * 4. hasActiveLobby() – state derived from current lobby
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
            expect(service.hasActiveLobby()).toBeFalse();
        });

        it('should have null lobby by default', () => {
            expect(service.getLobby()).toBeNull();
        });
    });

    describe('setLobby()', () => {
        it('should set lobby when called with GameInfo', () => {
            service.setLobby(mockGameInfo);

            expect(service.hasActiveLobby()).toBeTrue();
            expect(service.getLobby()).toEqual(mockGameInfo);
        });

        it('should overwrite existing lobby when setLobby is called again', () => {
            const otherLobby: GameInfo = { ...mockGameInfo, id: 'lobby-456' };
            service.setLobby(mockGameInfo);
            service.setLobby(otherLobby);

            expect(service.getLobby()).toEqual(otherLobby);
        });
    });

    describe('reset()', () => {
        it('should clear lobby', () => {
            service.setLobby(mockGameInfo);
            service.reset();

            expect(service.hasActiveLobby()).toBeFalse();
            expect(service.getLobby()).toBeNull();
        });

        it('should be idempotent when lobby is already empty', () => {
            service.reset();
            service.reset();

            expect(service.getLobby()).toBeNull();
        });
    });

    describe('hasActiveLobby()', () => {
        it('should return false when no lobby is set', () => {
            expect(service.hasActiveLobby()).toBeFalse();
        });

        it('should return true when lobby is set', () => {
            service.setLobby(mockGameInfo);
            expect(service.hasActiveLobby()).toBeTrue();
        });

        it('should return false after reset', () => {
            service.setLobby(mockGameInfo);
            service.reset();
            expect(service.hasActiveLobby()).toBeFalse();
        });
    });

    describe('getLobby()', () => {
        it('should return null when no lobby', () => {
            expect(service.getLobby()).toBeNull();
        });

        it('should return the same reference as passed to setLobby', () => {
            service.setLobby(mockGameInfo);
            expect(service.getLobby()).toBe(mockGameInfo);
        });
    });

    describe('getLobbyId()', () => {
        it('should return null when no lobby', () => {
            expect(service.getLobbyId()).toBeNull();
        });

        it('should return lobby id when lobby is set', () => {
            service.setLobby(mockGameInfo);
            expect(service.getLobbyId()).toBe('lobby-123');
        });

        it('should return null after reset', () => {
            service.setLobby(mockGameInfo);
            service.reset();
            expect(service.getLobbyId()).toBeNull();
        });
    });

    describe('updateLobby()', () => {
        it('should replace lobby with updated GameInfo', () => {
            service.setLobby(mockGameInfo);
            const updated: GameInfo = { ...mockGameInfo, isStarted: true, id: 'lobby-123' };
            service.updateLobby(updated);

            expect(service.getLobby()).toEqual(updated);
            expect(service.getLobbyId()).toBe('lobby-123');
        });

        it('should emit updated lobby on lobby$', (done) => {
            service.setLobby(mockGameInfo);
            const updated: GameInfo = { ...mockGameInfo, isStarted: true };
            service.updateLobby(updated);
            service.lobby$.subscribe((lobby: GameInfo | null) => {
                expect(lobby?.isStarted).toBeTrue();
                done();
            });
        });
    });

    describe('lobby$', () => {
        it('should emit null initially', (done) => {
            service.lobby$.subscribe((lobby: GameInfo | null) => {
                expect(lobby).toBeNull();
                done();
            });
        });

        it('should emit lobby after setLobby', (done) => {
            service.setLobby(mockGameInfo);
            service.lobby$.subscribe((lobby: GameInfo | null) => {
                expect(lobby).toEqual(mockGameInfo);
                done();
            });
        });

        it('should emit null after reset', (done) => {
            service.setLobby(mockGameInfo);
            service.reset();
            service.lobby$.subscribe((lobby: GameInfo | null) => {
                expect(lobby).toBeNull();
                done();
            });
        });
    });
});
