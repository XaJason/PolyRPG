//AI-DECLARATION : Test where 100% made by AI, since it's not evaluated

import { TestBed } from '@angular/core/testing';
import { GameService } from '@app/services/game/game.service';
import { LobbyLeaveService } from '@app/services/lobby-leave/lobby-leave.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { Player } from '@common/interface/player.interface';
import { of, throwError } from 'rxjs';

describe('LobbyLeaveService', () => {
    let service: LobbyLeaveService;

    let gameServiceSpy: jasmine.SpyObj<Pick<GameService, 'removePlayerFromGame' | 'deleteGame'>>;
    let playerServiceSpy: jasmine.SpyObj<Pick<PlayerService, 'getPlayer' | 'reset'>>;
    let lobbyServiceSpy: jasmine.SpyObj<Pick<LobbyService, 'getLobbyId' | 'getHostId' | 'reset'>>;
    let popupMessageServiceSpy: jasmine.SpyObj<Pick<PopupMessageService, 'showPopup'>>;
    let sessionCleanupServiceSpy: jasmine.SpyObj<Pick<SessionCleanupService, 'cleanupAndGoToJoinGame' | 'cleanupAndGoHome'>>;

    const mockPlayer = { id: 'player-1' } as Player;
    const gameId = 'game-1';
    const hostId = 'host-1';

    beforeEach(() => {
        gameServiceSpy = jasmine.createSpyObj<Pick<GameService, 'removePlayerFromGame' | 'deleteGame'>>('GameService', [
            'removePlayerFromGame',
            'deleteGame',
        ]);
        playerServiceSpy = jasmine.createSpyObj<Pick<PlayerService, 'getPlayer' | 'reset'>>('PlayerService', ['getPlayer', 'reset']);
        lobbyServiceSpy = jasmine.createSpyObj<Pick<LobbyService, 'getLobbyId' | 'getHostId' | 'reset'>>('LobbyService', [
            'getLobbyId',
            'getHostId',
            'reset',
        ]);
        popupMessageServiceSpy = jasmine.createSpyObj<Pick<PopupMessageService, 'showPopup'>>('PopupMessageService', ['showPopup']);
        sessionCleanupServiceSpy = jasmine.createSpyObj<Pick<SessionCleanupService, 'cleanupAndGoToJoinGame' | 'cleanupAndGoHome'>>(
            'SessionCleanupService',
            ['cleanupAndGoToJoinGame', 'cleanupAndGoHome'],
        );

        playerServiceSpy.getPlayer.and.returnValue(mockPlayer);
        lobbyServiceSpy.getLobbyId.and.returnValue(gameId);
        lobbyServiceSpy.getHostId.and.returnValue(hostId);
        gameServiceSpy.removePlayerFromGame.and.returnValue(of(void 0));
        gameServiceSpy.deleteGame.and.returnValue(of(void 0));
        TestBed.configureTestingModule({
            providers: [
                LobbyLeaveService,
                { provide: GameService, useValue: gameServiceSpy },
                { provide: PlayerService, useValue: playerServiceSpy },
                { provide: LobbyService, useValue: lobbyServiceSpy },
                { provide: PopupMessageService, useValue: popupMessageServiceSpy },
                { provide: SessionCleanupService, useValue: sessionCleanupServiceSpy },
            ],
        });

        service = TestBed.inject(LobbyLeaveService);
    });

    it('should finalize leave and show popup when a reason is provided', () => {
        service.leave('Lobby closed');

        expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledOnceWith('Lobby closed');
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
        expect(gameServiceSpy.removePlayerFromGame).not.toHaveBeenCalled();
        expect(gameServiceSpy.deleteGame).not.toHaveBeenCalled();
    });

    it('should remove non-host player and finalize leave', () => {
        lobbyServiceSpy.getHostId.and.returnValue(hostId);
        playerServiceSpy.getPlayer.and.returnValue(mockPlayer);

        service.leave();

        expect(gameServiceSpy.removePlayerFromGame).toHaveBeenCalledOnceWith(gameId, mockPlayer.id);
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
    });

    it('should kick all players and delete game when current player is host', () => {
        const hostPlayer = { id: hostId } as Player;
        playerServiceSpy.getPlayer.and.returnValue(hostPlayer);

        service.leave();

        expect(gameServiceSpy.deleteGame).toHaveBeenCalledOnceWith(gameId);
        expect(gameServiceSpy.removePlayerFromGame).not.toHaveBeenCalled();
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
    });

    it('should still finalize leave when remove player request fails', () => {
        gameServiceSpy.removePlayerFromGame.and.returnValue(throwError(() => new Error('remove failed')));

        service.leave();

        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
    });

    it('should still finalize leave when delete game request fails', () => {
        const hostPlayer = { id: hostId } as Player;
        playerServiceSpy.getPlayer.and.returnValue(hostPlayer);
        gameServiceSpy.deleteGame.and.returnValue(throwError(() => new Error('delete failed')));

        service.leave();

        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
    });

    it('should fallback to local cleanup when required data is missing', () => {
        playerServiceSpy.getPlayer.and.returnValue(null);

        service.leave();

        expect(gameServiceSpy.removePlayerFromGame).not.toHaveBeenCalled();
        expect(gameServiceSpy.deleteGame).not.toHaveBeenCalled();
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
    });

    it('should be idempotent once leave has been handled', () => {
        service.leave('Lobby closed');
        service.leave();

        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
        expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledTimes(1);
    });

    it('should leave to home when requested', () => {
        service.leaveToHome();

        expect(gameServiceSpy.removePlayerFromGame).toHaveBeenCalledOnceWith(gameId, mockPlayer.id);
        expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(1);
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).not.toHaveBeenCalled();
    });
});
