/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Service: `GameStoreService` — direct instantiation with `setInterval` stubbed.
 * The spec verifies combat-state synchronization in the reactive store: updates to
 * `combatInfo` and `playersInCombat` when combat data is reconciled or remains
 * partially out of sync.
 *
 * HAPPY PATHS:
 * - Combat info updates refresh the stored combat players when both combatants can be reconciled.
 *
 * EDGE CASES:
 * - If combat info cannot reconcile all combatants, the previous combatants are preserved.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { GameStoreService } from '@app/services/game/store/game-store.service';
import { GameStyle } from '@common/enum/game-style.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { CombatInfoPayload } from '@common/interface/socket-emit-payloads.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';

describe('GameStoreService', () => {
    let service: GameStoreService;
    const FULL_HEALTH = 10;
    const UPDATED_ATTACKER_HEALTH = 7;
    const UPDATED_DEFENDER_HEALTH = 9;

    const createPlayer = (id: string, name: string, remainingHealth = FULL_HEALTH): Player =>
        ({
            id,
            name,
            avatarIndex: 0,
            specs: {
                health: 10,
                speed: 4,
                attack: 5,
                defense: 4,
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
            isHost: id === 'p1',
            isVirtual: false,
            state: {
                remainingHealth,
                remainingMoves: 4,
                remainingActions: 1,
                numberOfBattlesWon: 0,
                hasFlag: false,
            },
        }) as Player;

    const createCombatInfo = (updatedPlayers: Player[]): CombatInfoPayload => {
        const actorA: PlayerCombatInfo = {
            player: updatedPlayers[0],
            round: 1,
            attackDieValue: 3,
            defenseDieValue: 2,
            attackPostureBonus: 2,
            defensePostureBonus: 0,
            iceMalus: 0,
            damageDealt: 2,
        };
        const actorB: PlayerCombatInfo = {
            player: updatedPlayers[1],
            round: 1,
            attackDieValue: 1,
            defenseDieValue: 4,
            attackPostureBonus: 0,
            defensePostureBonus: 2,
            iceMalus: 0,
            damageDealt: 0,
        };
        return { combatInfo: [actorA, actorB], players: updatedPlayers };
    };

    const createGame = (players: Player[]): Game =>
        ({
            id: 'game-1',
            isStarted: true,
            players,
            maxPlayers: 2,
            minPlayers: 2,
            gameMap: {
                id: 'map-1',
                name: 'Map',
                description: 'Map',
                mapSize: 'small',
                gameType: 'classic',
                isVisible: true,
                tiles: [],
            },
            debugMode: false,
            currentPlayerIndex: 0,
            turnOrder: players.map((player) => player.id),
            stats: {
                durationInSeconds: 0,
                usedSanctuariesPercentage: 0,
                usedDoorsPercentage: 0,
                flagHoldersCount: 0,
                globalVisitedTilesPercentage: 0,
            },
        }) as Game;

    beforeEach(() => {
        spyOn(globalThis, 'setInterval').and.returnValue(0 as unknown as ReturnType<typeof setInterval>);
        service = new GameStoreService();
    });

    it('should set combat info and keep playersInCombat synchronized with updated player state', () => {
        const initialPlayers = [createPlayer('p1', 'Alpha'), createPlayer('p2', 'Bravo')];
        service.setGame(createGame(initialPlayers));
        service.setPlayersInCombat(initialPlayers);

        const updatedPlayers = [createPlayer('p1', 'Alpha', UPDATED_ATTACKER_HEALTH), createPlayer('p2', 'Bravo', UPDATED_DEFENDER_HEALTH)];
        service.setCombatInfo(createCombatInfo(updatedPlayers));
        const playersInCombat = service.getPlayersInCombat()();

        expect(service.getCombatInfo()()?.players[0].state.remainingHealth).toBe(UPDATED_ATTACKER_HEALTH);
        expect(playersInCombat?.[0].state.remainingHealth).toBe(UPDATED_ATTACKER_HEALTH);
        expect(playersInCombat?.[1].state.remainingHealth).toBe(UPDATED_DEFENDER_HEALTH);
    });

    it('should keep the previous combatants when combat info cannot reconcile all combatants', () => {
        const initialPlayers = [createPlayer('p1', 'Alpha'), createPlayer('p2', 'Bravo')];
        service.setGame(createGame(initialPlayers));
        service.setPlayersInCombat(initialPlayers);

        const attacker = createPlayer('p1', 'Alpha', UPDATED_ATTACKER_HEALTH);
        const outsider = createPlayer('p3', 'Charlie', UPDATED_DEFENDER_HEALTH);
        service.setCombatInfo(createCombatInfo([attacker, outsider]));

        const playersInCombat = service.getPlayersInCombat()();
        expect(playersInCombat?.[0].state.remainingHealth).toBe(FULL_HEALTH);
        expect(playersInCombat?.[1].state.remainingHealth).toBe(FULL_HEALTH);
    });

    it('should compute the current turn player and active player count from the stored game state', () => {
        const alpha = createPlayer('p1', 'Alpha');
        const bravo = createPlayer('p2', 'Bravo');
        bravo.state.hasLeftGame = true;

        service.setGame(createGame([alpha, bravo]));
        service.setCurrentTurnPlayerId(alpha.id);

        expect(service.getCurrentTurnPlayer()()).toBe(alpha);
        expect(service.getCurrentPlayerCount()()).toBe(1);

        service.setCurrentTurnPlayerId(null);
        expect(service.getCurrentTurnPlayer()()).toBeNull();
    });

    it('should return default values when no game is stored yet', () => {
        expect(service.getCurrentTurnPlayer()()).toBeNull();
        expect(service.getCurrentPlayerCount()()).toBe(0);

        expect(() => service.setDebugMode(true)).not.toThrow();
        expect(() => service.updatePlayers([createPlayer('p1', 'Alpha')])).not.toThrow();
        expect(() => service.setEndedAtMs(Date.now())).not.toThrow();

        expect(service.getGame()()).toBeNull();
    });
});
