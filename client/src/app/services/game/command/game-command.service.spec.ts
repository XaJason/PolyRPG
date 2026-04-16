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
});
