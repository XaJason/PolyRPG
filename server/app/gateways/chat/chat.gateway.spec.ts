import { ChatGateway } from '@app/gateways/chat/chat.gateway';
import { ChatEvents } from '@common/enum/chat-events.enum';
import { ChatMessage } from '@common/interface/chat-message.interface';
import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SinonStubbedInstance, createStubInstance, stub } from 'sinon';
import { BroadcastOperator, Server, Socket } from 'socket.io';

describe('ChatGateway', () => {
    let gateway: ChatGateway;
    let logger: SinonStubbedInstance<Logger>;
    let socket: SinonStubbedInstance<Socket>;
    let server: SinonStubbedInstance<Server>;
    const testRoomId = 'game-123';
    const payload = { roomId: testRoomId, message: 'Test message' };

    beforeEach(async () => {
        logger = createStubInstance(Logger);
        socket = createStubInstance<Socket>(Socket);
        server = createStubInstance<Server>(Server);
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ChatGateway,
                {
                    provide: Logger,
                    useValue: logger,
                },
            ],
        }).compile();

        gateway = module.get<ChatGateway>(ChatGateway);
        gateway['server'] = server;
    });

    it('should be defined', () => {
        expect(gateway).toBeDefined();
    });

    it('joinRoom() should join the socket room', () => {
        gateway.joinRoom(socket, testRoomId);
        expect(socket.join.calledWith(testRoomId)).toBeTruthy();
    });

    it('roomMessage() should not send message if socket not in the room', () => {
        stub(socket, 'rooms').value(new Set(['another room']));
        gateway.roomMessage(socket, payload);
        expect(server.to.called).toBeFalsy();
    });

    it('roomMessage() should send message if socket in the room', () => {
        expect.assertions(2);
        stub(socket, 'rooms').value(new Set([testRoomId]));
        server.to.returns({
            emit: (event: string, data: ChatMessage) => {
                expect(event).toEqual(ChatEvents.RoomMessage);
                expect(data.text).toEqual(payload.message);
            },
        } as BroadcastOperator<unknown, unknown>);
        gateway.roomMessage(socket, payload);
    });

    it('socket connection should be logged', () => {
        gateway.handleConnection(socket);
        expect(logger.log.calledOnce).toBeTruthy();
    });

    it('socket disconnection should be logged', () => {
        gateway.handleDisconnect(socket);
        expect(logger.log.calledOnce).toBeTruthy();
    });
});
