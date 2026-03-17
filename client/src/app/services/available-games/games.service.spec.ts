/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies GamesService logic in isolation: constructor-time socket setup
 * and HTTP game fetching.
 * SocketService is replaced with a Jasmine spy so no real WebSocket connections
 * are made. DestroyRef is mocked to satisfy Angular's DI without triggering
 * real lifecycle teardown. HTTP calls are intercepted via HttpTestingController
 * so no real network requests are made.
 *
 * EDGE CASES:
 * - getAllGames — empty response: the server may return an empty array;
 *   the observable must emit [] without error so callers can safely iterate
 *   without a null-check.
 * - getAllGames — HTTP 500: a server error must propagate to the subscriber
 *   rather than being silently swallowed, so the caller can handle it (e.g.
 *   show a popup and redirect home, as JoinPageComponent does).
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { GameInfo } from '@common/interface/game.interface';
import { environment } from '@env/environment';
import { AvailableGamesService } from './available-games.service';

describe('AvailableGamesService', () => {
    let service: AvailableGamesService;
    let httpTesting: HttpTestingController;
    let socketServiceSpy: jasmine.SpyObj<SocketService>;
    let destroyRefSpy: jasmine.SpyObj<DestroyRef>;

    const apiUrl = `${environment.serverUrl}/game`;

    beforeEach(() => {
        destroyRefSpy = jasmine.createSpyObj<DestroyRef>('DestroyRef', ['onDestroy']);

        socketServiceSpy = jasmine.createSpyObj('SocketService', ['joinOnConnect', 'bindToSubject', 'unSubscribe']);

        TestBed.configureTestingModule({
            providers: [
                AvailableGamesService,
                provideHttpClient(),
                provideHttpClientTesting(),
                { provide: SocketService, useValue: socketServiceSpy },
                { provide: DestroyRef, useValue: destroyRefSpy },
            ],
        });

        service = TestBed.inject(AvailableGamesService);
        httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpTesting.verify();
    });

    describe('Constructor', () => {
        it('should create', () => {
            expect(service).toBeTruthy();
        });

        it('should join available games room on connect', () => {
            expect(socketServiceSpy.joinOnConnect).toHaveBeenCalledOnceWith(SocketEvents.JoinAvailableGamesRoom, undefined, jasmine.anything());
        });

        it('should bind onAvailableGamesUpdated$ to socket event', () => {
            expect(socketServiceSpy.bindToSubject).toHaveBeenCalledOnceWith(SocketEvents.AvailableGamesUpdated, service.onAvailableGamesUpdated$);
        });
    });

    describe('getAllGames', () => {
        it('should make a GET request to the correct API URL', () => {
            service.getAvailableGames().subscribe();
            const req = httpTesting.expectOne(apiUrl);
            expect(req.request.method).toBe('GET');
            req.flush([]);
        });

        it('should return the list of games from the server', () => {
            const mockGames = [{ id: 'g1' }, { id: 'g2' }] as GameInfo[];
            let result: GameInfo[] | undefined;

            service.getAvailableGames().subscribe((games) => (result = games));

            httpTesting.expectOne(apiUrl).flush(mockGames);
            expect(result).toEqual(mockGames);
        });

        it('should return an empty array when server returns none', () => {
            let result: GameInfo[] | undefined;

            service.getAvailableGames().subscribe((games) => (result = games));

            httpTesting.expectOne(apiUrl).flush([]);
            expect(result).toEqual([]);
        });

        it('should propagate HTTP errors to the subscriber', () => {
            let errorReceived: unknown;

            service.getAvailableGames().subscribe({ error: (e) => (errorReceived = e) });

            httpTesting.expectOne(apiUrl).flush('Server error', {
                status: 500,
                statusText: 'Internal Server Error',
            });

            expect(errorReceived).toBeTruthy();
        });
    });

    describe('onAvailableGamesUpdated$', () => {
        it('should emit when next() is called', () => {
            let emitted = false;
            service.onAvailableGamesUpdated$.subscribe(() => (emitted = true));
            service.onAvailableGamesUpdated$.next();
            expect(emitted).toBeTrue();
        });
    });
});
