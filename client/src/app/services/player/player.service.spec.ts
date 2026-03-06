/**
 * PlayerService Unit Tests
 *
 * TEST STRATEGY:
 * This file tests the PlayerService which manages the current player's information
 * across components (e.g. from player creation to lobby).
 *
 * Validation category: Client-side service logic (Service de logique côté site web)
 *
 * Elements tested:
 * 1. Service creation
 * 2. Storing player via setPlayer
 * 3. Reading player via getPlayer and the observable
 * 4. Resetting player
 *
 * Mocking approach:
 * - No external dependencies; the service is self-contained (BehaviorSubject-based state)
 *
 * Edge cases tested:
 * - Initial state is null (no player set)
 * - Overwriting existing player info with new data
 * - Resetting after player info has been set
 */

import { TestBed } from '@angular/core/testing';
import { PlayerService } from '@app/services/player/player.service';
import { GameStyle } from '@common/enum/game-style.enum';
import { Player } from '@common/interface/player.interface';

const MOCK_AVATAR_INDEX = 3;
const UPDATED_AVATAR_INDEX = 7;
const MOCK_HEALTH = 8;
const MOCK_SPEED = 6;
const MOCK_ATTACK = 4;
const MOCK_DEFENSE = 4;

describe('PlayerService', () => {
    let service: PlayerService;

    const mockPlayer: Player = {
        id: '',
        avatarIndex: MOCK_AVATAR_INDEX,
        name: 'TestPlayer',
        stats: {
            health: MOCK_HEALTH,
            speed: MOCK_SPEED,
            attack: MOCK_ATTACK,
            defense: MOCK_DEFENSE,
            style: GameStyle.Offensive,
        },
        state: {
            remainingHealth: MOCK_HEALTH,
            remainingMoves: 0,
            remainingActions: 0,
            numberOfBattlesWon: 0,
        },
        isHost: false,
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [PlayerService],
        });
        service = TestBed.inject(PlayerService);
    });

    describe('Service Creation', () => {
        it('should be created', () => {
            expect(service).toBeTruthy();
        });
    });

    describe('getPlayer()', () => {
        /**
         * EDGE CASE: Initial state
         * Reason: Before any player is set, the service should return null.
         */
        it('should return null initially when no player has been set', () => {
            expect(service.getPlayer()).toBeNull();
        });
    });

    describe('setPlayer()', () => {
        /**
         * Test: Store player
         * Reason: Verifies the service correctly stores the player
         * and makes it retrievable via getPlayer.
         */
        it('should store player and make it retrievable', () => {
            service.setPlayer(mockPlayer);
            expect(service.getPlayer()).toEqual(mockPlayer);
        });

        /**
         * EDGE CASE: Overwriting existing player
         * Reason: A player could re-enter the creation page and submit new info;
         * the service must replace the previous data entirely.
         */
        it('should overwrite previous player with new data', () => {
            service.setPlayer(mockPlayer);

            const updatedPlayer: Player = {
                ...mockPlayer,
                name: 'UpdatedPlayer',
                avatarIndex: UPDATED_AVATAR_INDEX,
            };
            service.setPlayer(updatedPlayer);

            expect(service.getPlayer()).toEqual(updatedPlayer);
        });
    });

    describe('player$ (observable)', () => {
        /**
         * Test: Observable exposure
         * Reason: Components consuming the service should be able to reactively
         * read the player through the observable.
         */
        it('should expose player as an observable', (done) => {
            service.setPlayer(mockPlayer);
            service.player$.subscribe((player) => {
                expect(player).toEqual(mockPlayer);
                done();
            });
        });

        it('should emit null from the observable when no player has been set', (done) => {
            service.player$.subscribe((player) => {
                expect(player).toBeNull();
                done();
            });
        });
    });

    describe('reset()', () => {
        /**
         * Test: Reset player
         * Reason: When the player leaves a game or returns to the main menu,
         * the stored player should be cleared.
         */
        it('should reset player to null', () => {
            service.setPlayer(mockPlayer);
            service.reset();
            expect(service.getPlayer()).toBeNull();
        });

        /**
         * Test: Observable emits after reset
         * Reason: Subscribers to player$ must receive null when reset() is called.
         */
        it('should emit null via observable after reset', () => {
            const emissions: (Player | null)[] = [];
            service.player$.subscribe((player) => emissions.push(player));
            service.setPlayer(mockPlayer);
            service.reset();
            const EXPECTED_EMISSION_COUNT = 3; // initial null, then player, then null
            expect(emissions.length).toBe(EXPECTED_EMISSION_COUNT);
            expect(emissions[2]).toBeNull();
        });

        /**
         * EDGE CASE: Reset when already null
         * Reason: Calling reset when no player exists should not throw.
         */
        it('should not throw when resetting with no existing player', () => {
            expect(() => service.reset()).not.toThrow();
            expect(service.getPlayer()).toBeNull();
        });
    });
});
