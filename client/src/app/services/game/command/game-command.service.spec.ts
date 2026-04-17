/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Service: `GameCommandService` — `TestBed` with a stubbed `SocketService`.
 * `SocketService.emit` is a spy; the spec verifies that combat commands are forwarded
 * with the exact socket event and payload shape expected by the gateway.
 *
 * HAPPY PATHS:
 * - `playerAttack` emits `PlayerAttack` with the provided payload.
 * - `choosePosture` emits `ChoosePosture` with the provided payload.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { TestBed } from '@angular/core/testing';
import { SocketService } from '@app/services/socket/socket.service';
import { Direction } from '@common/enum/direction.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { GameCommandService } from './game-command.service';

describe('GameCommandService', () => {
    let service: GameCommandService;
    let emitSpy: jasmine.Spy;

    beforeEach(() => {
        emitSpy = jasmine.createSpy('emit');

        TestBed.configureTestingModule({
            providers: [GameCommandService, { provide: SocketService, useValue: { emit: emitSpy } }],
        });

        service = TestBed.inject(GameCommandService);
    });

    it('should emit PlayerAttack with the provided payload', () => {
        const payload = {
            gameId: 'bdbdf5dc-d919-41a9-b712-2289f2ee5c26',
            playerId: 'attacker-1',
            direction: Direction.Up,
        };

        service.playerAttack(payload);

        expect(emitSpy).toHaveBeenCalledWith(SocketEvents.PlayerAttack, payload);
    });

    it('should emit ChoosePosture with the provided payload', () => {
        const payload = {
            gameId: '0baf8167-c487-4ca5-99be-abf11d4468af',
            playerId: 'fighter-2',
            posture: CombatPosture.Defensive,
        };

        service.choosePosture(payload);

        expect(emitSpy).toHaveBeenCalledWith(SocketEvents.ChoosePosture, payload);
    });

    it('should emit every game command with the expected socket event and payload', () => {
        const kickPayload = {
            gameId: 'game-kick',
            kickedPlayerId: 'player-kicked',
        };
        const movePayload = {
            gameId: 'game-move',
            playerId: 'player-move',
            direction: Direction.Left,
        };
        const actionPayload = {
            gameId: 'game-action',
            playerId: 'player-action',
            direction: Direction.Up,
        };
        const sanctuaryPayload = {
            gameId: 'game-sanctuary',
            playerId: 'player-sanctuary',
            direction: Direction.Right,
            mode: SanctuaryInteractionMode.DoubleOrNothing,
        };
        const endTurnPayload = {
            gameId: 'game-end-turn',
            playerId: 'player-end-turn',
        };
        const debugPayload = {
            gameId: 'game-debug',
            debugMode: true,
        };
        const teleportPayload = {
            gameId: 'game-teleport',
            playerId: 'player-teleport',
            destination: { x: 2, y: 3 },
        };
        const startGamePayload = {
            gameId: 'game-start',
        };

        service.kickPlayer(kickPayload);
        service.playerMove(movePayload);
        service.toggleDoor(actionPayload);
        service.interactWithSanctuary(sanctuaryPayload);
        service.endTurn(endTurnPayload);
        service.toggleDebugMode(debugPayload);
        service.teleport(teleportPayload);
        service.startGame(startGamePayload);

        expect(emitSpy.calls.allArgs()).toEqual([
            [SocketEvents.PlayerKick, kickPayload],
            [SocketEvents.PlayerMove, movePayload],
            [SocketEvents.DoorToggle, actionPayload],
            [SocketEvents.SanctuaryInteract, sanctuaryPayload],
            [SocketEvents.EndTurn, endTurnPayload],
            [SocketEvents.SetDebugMode, debugPayload],
            [SocketEvents.Teleport, teleportPayload],
            [SocketEvents.StartGame, startGamePayload],
        ]);
    });
});
