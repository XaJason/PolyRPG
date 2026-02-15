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
 * 2. Storing player info via setPlayerInfo
 * 3. Reading player info via getPlayerInfo and the observable
 * 4. Resetting player info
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
import { PlayerService } from '@app/services/player.service';
import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerInfo } from '@common/interface/player.interface';

const MOCK_AVATAR_INDEX = 3;
const UPDATED_AVATAR_INDEX = 7;
const MOCK_HEALTH = 8;
const MOCK_SPEED = 6;
const MOCK_ATTACK = 4;
const MOCK_DEFENSE = 4;

describe('PlayerService', () => {
    let service: PlayerService;

    const mockPlayerInfo: PlayerInfo = {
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

    describe('getPlayerInfo()', () => {
        /**
         * EDGE CASE: Initial state
         * Reason: Before any player is set, the service should return null.
         */
        it('should return null initially when no player info has been set', () => {
            expect(service.getPlayerInfo()).toBeNull();
        });
    });

    describe('setPlayerInfo()', () => {
        /**
         * Test: Store player info
         * Reason: Verifies the service correctly stores the player info
         * and makes it retrievable via getPlayerInfo.
         */
        it('should store player info and make it retrievable', () => {
            service.setPlayerInfo(mockPlayerInfo);
            expect(service.getPlayerInfo()).toEqual(mockPlayerInfo);
        });

        /**
         * EDGE CASE: Overwriting existing player info
         * Reason: A player could re-enter the creation page and submit new info;
         * the service must replace the previous data entirely.
         */
        it('should overwrite previous player info with new data', () => {
            service.setPlayerInfo(mockPlayerInfo);

            const updatedInfo: PlayerInfo = {
                ...mockPlayerInfo,
                name: 'UpdatedPlayer',
                avatarIndex: UPDATED_AVATAR_INDEX,
            };
            service.setPlayerInfo(updatedInfo);

            expect(service.getPlayerInfo()).toEqual(updatedInfo);
        });
    });

    describe('playerInfo$ (observable)', () => {
        /**
         * Test: Observable exposure
         * Reason: Components consuming the service should be able to reactively
         * read the player info through the observable.
         */
        it('should expose player info as an observable', (done) => {
            service.setPlayerInfo(mockPlayerInfo);
            service.playerInfo$.subscribe((info) => {
                expect(info).toEqual(mockPlayerInfo);
                done();
            });
        });

        it('should emit null from the observable when no player info has been set', (done) => {
            service.playerInfo$.subscribe((info) => {
                expect(info).toBeNull();
                done();
            });
        });
    });

    describe('reset()', () => {
        /**
         * Test: Reset player info
         * Reason: When the player leaves a game or returns to the main menu,
         * the stored info should be cleared.
         */
        it('should reset player info to null', () => {
            service.setPlayerInfo(mockPlayerInfo);
            service.reset();
            expect(service.getPlayerInfo()).toBeNull();
        });

        /**
         * EDGE CASE: Reset when already null
         * Reason: Calling reset when no player info exists should not throw.
         */
        it('should not throw when resetting with no existing player info', () => {
            expect(() => service.reset()).not.toThrow();
            expect(service.getPlayerInfo()).toBeNull();
        });
    });
});
