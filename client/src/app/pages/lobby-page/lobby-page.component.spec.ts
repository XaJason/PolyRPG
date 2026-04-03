/**
 * TESTING STRATEGY (Sprint 2)
 * Verifies LobbyPageComponent class logic in isolation. Tests home button
 * action to ensure it allows the user to leave the lobby.
 * All injected services are replaced with Jasmine spies. GameService
 * observables are stubbed with Subjects so the component can subscribe
 * without real sockets. DestroyRef is not mocked — TestBed provides a
 * real instance so takeUntilDestroyed works correctly.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */
import { TestBed } from '@angular/core/testing';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { GameInfo } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { LobbyPageComponent } from './lobby-page.component';

const mockPlayer: Player = { id: 'player-1' } as Player;

describe('LobbyPageComponent', () => {
    let component: LobbyPageComponent;
    let chatServiceSpy: jasmine.SpyObj<ChatService>;
    let gameServiceSpy: jasmine.SpyObj<GameService>;
    let lobbyServiceSpy: jasmine.SpyObj<LobbyService>;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let playerServiceSpy: jasmine.SpyObj<PlayerService>;
    let popupMessageServiceSpy: jasmine.SpyObj<PopupMessageService>;
    let sessionLeaveServiceSpy: jasmine.SpyObj<SessionLeaveService>;

    beforeEach(() => {
        chatServiceSpy = jasmine.createSpyObj('ChatService', ['initialize']);

        gameServiceSpy = jasmine.createSpyObj('GameService', ['startGame', 'addVirtualPlayerToGame'], {
            onGameStateChanged$: new Subject(),
            onLobbyNotification$: new Subject(),
            onClosedGame$: new Subject(),
            onGameStarted$: new Subject(),
            onGameReady$: new Subject(),
        });
        gameServiceSpy.addVirtualPlayerToGame.and.returnValue(of({} as Player));

        lobbyServiceSpy = jasmine.createSpyObj('LobbyService', ['getLobbyId', 'updateLobby'], {
            lobby$: new BehaviorSubject<GameInfo | null>(null),
        });

        navigationServiceSpy = jasmine.createSpyObj('NavigationService', ['goToJoinGame', 'goToGame']);
        playerServiceSpy = jasmine.createSpyObj('PlayerService', ['getPlayer', 'isHost']);
        popupMessageServiceSpy = jasmine.createSpyObj('PopupMessageService', ['showPopup']);
        sessionLeaveServiceSpy = jasmine.createSpyObj('SessionLeaveService', ['leaveToHome']);

        playerServiceSpy.getPlayer.and.returnValue(mockPlayer);
        playerServiceSpy.isHost.and.returnValue(false);
        lobbyServiceSpy.getLobbyId.and.returnValue('game-1');

        TestBed.configureTestingModule({
            providers: [
                LobbyPageComponent,
                { provide: ChatService, useValue: chatServiceSpy },
                { provide: GameService, useValue: gameServiceSpy },
                { provide: LobbyService, useValue: lobbyServiceSpy },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: PlayerService, useValue: playerServiceSpy },
                { provide: PopupMessageService, useValue: popupMessageServiceSpy },
                { provide: SessionLeaveService, useValue: sessionLeaveServiceSpy },
            ],
        });

        component = TestBed.inject(LobbyPageComponent);
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('action should call sessionLeaveService.leaveToHome()', () => {
        component['homeButtonOverride'].action?.();
        expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledTimes(1);
    });
});
