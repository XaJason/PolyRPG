/**
 * TEST STRATEGY
 * Stateless logic verification
 *
 * EDGE CASES:
 * - handleJoinAdmin: Ensure that the socket joins the correct room.
 * - emitGameUpdate: Verify that the correct event is emitted to the admin room.
 * - onModuleDestroy: Confirm that the server is properly closed without errors.
 */

import { GameEvents } from '@common/enum/game-events.enum';
import { SocketRooms } from '@common/enum/rooms.enum';
import { GeneralGateway } from './general.gateway';
import { Server, Socket } from 'socket.io';

describe('GeneralGateway', () => {
    let gateway: GeneralGateway;
    let server: Server;
    let socket: Socket;

    beforeEach(() => {
        gateway = new GeneralGateway();
        server = {
            to: jest.fn().mockReturnThis(),
            emit: jest.fn(),
            close: jest.fn((cb: (err?: Error) => void) => cb()),
        } as unknown as Server;
        socket = { join: jest.fn() } as unknown as Socket;
        (gateway as unknown as { server: Server }).server = server;
    });

    it('should join admin room on handleJoinAdmin', () => {
        gateway.handleJoinAdmin(socket);

        expect(socket.join).toHaveBeenCalledTimes(1);
        expect(socket.join).toHaveBeenCalledWith(SocketRooms.AdminRoom);
    });

    it('should emit game update to admin room', () => {
        gateway.emitGameUpdate();

        expect(server.to).toHaveBeenCalledWith(SocketRooms.AdminRoom);
        expect(server.emit).toHaveBeenCalledWith(GameEvents.RequestReload);
    });

    it('should close server on module destroy', async () => {
        await expect(gateway.onModuleDestroy()).resolves.toBeUndefined();
        expect(server.close).toHaveBeenCalled();
    });
});
