/**
 * TESTING STRATEGY (Sprint 2)
 * Verifies that GameMapService sends the correct HTTP method, URL, and body
 * for each API call, and that it propagates server errors to the caller.
 * HttpTestingController intercepts all requests so no real network calls are made.
 * SocketService is not under test here and is provided as a no-op stub.
 *
 * EDGE CASES:
 * - fetchImages: on preview fetch failure, the map must be populated with
 *   FALLBACK_PREVIEW_IMAGE instead of leaving the entry absent or undefined.
 * - fetchImages: game IDs no longer in the selected set must be pruned from
 *   gamePreviews before new fetches run, preventing stale entries from accumulating.
 * - updateVisibility with false: the boolean must be serialized as-is in the
 *   body — a falsy check on the value would silently drop it.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FALLBACK_PREVIEW_IMAGE } from '@app/constants/app.constants';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMap, GameMapCreationCall, GameMapInfo, GameMapUpdateCall } from '@common/interface/game-map.interface';
import { environment } from '@env/environment';
import { HttpStatus } from '@app/enums/http-status.enum';

describe('GameMapService', () => {
    let service: GameMapService;
    let httpMock: HttpTestingController;
    let mockSocketService: jasmine.SpyObj<SocketService>;
    const apiUrl = `${environment.serverUrl}/game-map`;

    beforeEach(() => {
        mockSocketService = jasmine.createSpyObj('SocketService', ['joinOnConnect', 'bindToSubject', 'unSubscribe']);

        TestBed.configureTestingModule({
            providers: [GameMapService, provideHttpClient(), provideHttpClientTesting(), { provide: SocketService, useValue: mockSocketService }],
        });
        service = TestBed.inject(GameMapService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('getAllGameMaps', () => {
        it('should GET /game-map and return a list of GameMapInfo', () => {
            const mockGames: GameMapInfo[] = [
                { id: '1', name: 'Game 1', description: 'Test', mapSize: MapSize.Size10X10, gameType: GameType.Classic, isVisible: true },
            ];
            service.getAllGameMaps().subscribe((games) => expect(games).toEqual(mockGames));

            const req = httpMock.expectOne(apiUrl);
            expect(req.request.method).toBe('GET');
            req.flush(mockGames);
        });

        it('should return an empty array when the server returns no games', () => {
            service.getAllGameMaps().subscribe((games) => expect(games).toEqual([]));

            httpMock.expectOne(apiUrl).flush([]);
        });

        it('should propagate a 500 error to the caller', () => {
            service.getAllGameMaps().subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.InternalServerError) });

            httpMock.expectOne(apiUrl).flush(null, { status: HttpStatus.InternalServerError, statusText: 'Internal Server Error' });
        });
    });

    describe('getGameMap', () => {
        it('should GET /game-map/:id and return the game map', () => {
            const mockMap: GameMap = { id: '1', name: 'Test' } as GameMap;
            service.getGameMap('1').subscribe((map) => expect(map).toEqual(mockMap));

            const req = httpMock.expectOne(`${apiUrl}/1`);
            expect(req.request.method).toBe('GET');
            req.flush(mockMap);
        });

        it('should propagate a 404 error when the game map is not found', () => {
            service.getGameMap('missing').subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.NotFound) });

            httpMock.expectOne(`${apiUrl}/missing`).flush(null, { status: HttpStatus.NotFound, statusText: 'Not Found' });
        });
    });

    describe('getGameMapPreview', () => {
        it('should GET /game-map/:id/preview', () => {
            const preview = { id: '1', previewImage: 'data:image/png;base64,abc' };
            service.getGameMapPreview('1').subscribe((p) => expect(p).toEqual(preview));

            const req = httpMock.expectOne(`${apiUrl}/1/preview`);
            expect(req.request.method).toBe('GET');
            req.flush(preview);
        });

        it('should propagate a 404 error when no preview exists', () => {
            service.getGameMapPreview('missing').subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.NotFound) });

            httpMock.expectOne(`${apiUrl}/missing/preview`).flush(null, { status: HttpStatus.NotFound, statusText: 'Not Found' });
        });
    });

    describe('getTemplateGameMap', () => {
        it('should GET /game-map/template with gameType and mapSize query params', () => {
            const mockTemplate = { tiles: [] } as unknown as GameMap;
            service.getTemplateGameMap(GameType.Classic, MapSize.Size10X10).subscribe((t) => expect(t).toEqual(mockTemplate));

            const req = httpMock.expectOne((r) => r.url === `${apiUrl}/template`);
            expect(req.request.method).toBe('GET');
            expect(req.request.params.get('gameType')).toBe(GameType.Classic);
            expect(req.request.params.get('mapSize')).toBe(MapSize.Size10X10);
            req.flush(mockTemplate);
        });

        it('should propagate a 400 error for an invalid map size', () => {
            service.getTemplateGameMap(GameType.Classic, 'invalid').subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.BadRequest) });

            httpMock.expectOne((r) => r.url === `${apiUrl}/template`).flush(null, { status: HttpStatus.BadRequest, statusText: 'Bad Request' });
        });
    });

    describe('createGameMap', () => {
        it('should POST /game-map with the creation payload and return the new id', () => {
            const payload = { name: 'New Map' } as GameMapCreationCall;
            service.createGameMap(payload).subscribe((res) => expect(res).toEqual({ id: 'new-id' }));

            const req = httpMock.expectOne(apiUrl);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual(payload);
            req.flush({ id: 'new-id' });
        });

        it('should propagate a 409 error when the map name already exists', () => {
            const duplicate = { name: 'Duplicate' } as GameMapCreationCall;
            service.createGameMap(duplicate).subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.Conflict) });

            httpMock.expectOne(apiUrl).flush(null, { status: HttpStatus.Conflict, statusText: 'Conflict' });
        });
    });

    describe('updateGameMap', () => {
        it('should PUT /game-map/:id with the update payload', () => {
            const payload = { name: 'Updated' } as GameMapUpdateCall;
            service.updateGameMap('1', payload).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/1`);
            expect(req.request.method).toBe('PUT');
            expect(req.request.body).toEqual(payload);
            req.flush(null);
        });

        it('should propagate a 404 error when the game map is not found', () => {
            service.updateGameMap('missing', {} as GameMapUpdateCall).subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.NotFound) });

            httpMock.expectOne(`${apiUrl}/missing`).flush(null, { status: HttpStatus.NotFound, statusText: 'Not Found' });
        });
    });

    describe('updateGameMapPreview', () => {
        it('should PUT /game-map/:id/preview with the preview image', () => {
            service.updateGameMapPreview('1', 'data:image/png;base64,abc').subscribe();

            const req = httpMock.expectOne(`${apiUrl}/1/preview`);
            expect(req.request.method).toBe('PUT');
            expect(req.request.body).toEqual({ previewImage: 'data:image/png;base64,abc' });
            req.flush(null);
        });

        it('should propagate a 404 error when the game map is not found', () => {
            service.updateGameMapPreview('missing', 'img').subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.NotFound) });

            httpMock.expectOne(`${apiUrl}/missing/preview`).flush(null, { status: HttpStatus.NotFound, statusText: 'Not Found' });
        });
    });

    describe('deleteGameMap', () => {
        it('should DELETE /game-map/:id', () => {
            service.deleteGameMap('1').subscribe();

            const req = httpMock.expectOne(`${apiUrl}/1`);
            expect(req.request.method).toBe('DELETE');
            req.flush(null);
        });

        it('should propagate a 404 error when the game map is not found', () => {
            service.deleteGameMap('missing').subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.NotFound) });

            httpMock.expectOne(`${apiUrl}/missing`).flush(null, { status: HttpStatus.NotFound, statusText: 'Not Found' });
        });
    });

    describe('updateVisibility', () => {
        it('should PATCH /game-map/:id/visibility with the isVisible value', () => {
            service.updateVisibility('1', true).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/1/visibility`);
            expect(req.request.method).toBe('PATCH');
            expect(req.request.body).toEqual({ isVisible: true });
            req.flush(null);
        });

        it('should serialize false as-is in the request body', () => {
            service.updateVisibility('1', false).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/1/visibility`);
            expect(req.request.body).toEqual({ isVisible: false });
            req.flush(null);
        });

        it('should propagate a 404 error when the game map is not found', () => {
            service.updateVisibility('missing', true).subscribe({ error: (err) => expect(err.status).toBe(HttpStatus.NotFound) });

            httpMock.expectOne(`${apiUrl}/missing/visibility`).flush(null, { status: HttpStatus.NotFound, statusText: 'Not Found' });
        });
    });

    describe('fetchImages', () => {
        it('should populate gamePreviews with fetched images for all selected games', () => {
            const games: GameMapInfo[] = [{ id: '1' } as GameMapInfo];
            const previews = new Map<string, string>();

            service.fetchImages(games, previews);

            httpMock.expectOne(`${apiUrl}/1/preview`).flush({ previewImage: 'data:image/png;base64,abc' });
            expect(previews.get('1')).toBe('data:image/png;base64,abc');
        });

        it('should fall back to FALLBACK_PREVIEW_IMAGE when the preview fetch fails', () => {
            const games: GameMapInfo[] = [{ id: '1' } as GameMapInfo];
            const previews = new Map<string, string>();

            service.fetchImages(games, previews);

            httpMock.expectOne(`${apiUrl}/1/preview`).flush(null, { status: HttpStatus.NotFound, statusText: 'Not Found' });
            expect(previews.get('1')).toBe(FALLBACK_PREVIEW_IMAGE);
        });

        it('should remove stale entries for games no longer in the selected set', () => {
            const games: GameMapInfo[] = [{ id: '2' } as GameMapInfo];
            const previews = new Map<string, string>([['1', 'stale-image']]);

            service.fetchImages(games, previews);

            httpMock.expectOne(`${apiUrl}/2/preview`).flush({ previewImage: 'img' });
            expect(previews.has('1')).toBe(false);
        });
    });
});
