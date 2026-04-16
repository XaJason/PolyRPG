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
 * 3. Reading player via getPlayer
 * 4. Resetting player
 *
 * Mocking approach:
 * - No external dependencies; the service is self-contained (BehaviorSubject-based state)
 *
 * Edge cases tested:
 * - Resetting when no player exists does not throw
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
        specs: {
            health: MOCK_HEALTH,
            speed: MOCK_SPEED,
            attack: MOCK_ATTACK,
            defense: MOCK_DEFENSE,
            style: GameStyle.Offensive,
        },
        stats: {
            numberOfTurns: 0,
            numberOfBattles: 0,
            numberOfBattlesWon: 0,
            numberOfBattlesLost: 0,
            totalHealthLost: 0,
            totalDamageDealt: 0,
            visitedTilesPercentage: 0,
        },
        isVirtual: false,
        state: {
            remainingHealth: MOCK_HEALTH,
            remainingMoves: 0,
            remainingActions: 0,
            numberOfBattlesWon: 0,
            hasFlag: false,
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
        it('should return null initially when no player has been set', () => {
            expect(service.getPlayer()).toBeNull();
        });
    });

    describe('setPlayer()', () => {
        it('should store player and make it retrievable', () => {
            service.setPlayer(mockPlayer);
            expect(service.getPlayer()).toEqual(mockPlayer);
        });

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

    describe('reset()', () => {
        it('should reset player to null', () => {
            service.setPlayer(mockPlayer);
            service.reset();
            expect(service.getPlayer()).toBeNull();
        });

        it('should not throw when resetting with no existing player', () => {
            expect(() => service.reset()).not.toThrow();
            expect(service.getPlayer()).toBeNull();
        });
    });
});
