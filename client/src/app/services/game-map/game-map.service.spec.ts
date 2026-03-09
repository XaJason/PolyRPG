import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMap, GameMapInfo } from '@common/interface/game-map.interface';
import { environment } from '@env/environment';

// Test strategy (AI-generated comments):
// - Verify each method sends the correct HTTP request to the right endpoint.
// - Verify request bodies when a payload is expected.
// - Add simple edge cases to confirm robustness with minimal data.
describe('GameService', () => {
    let service: GameMapService;
    let httpMock: HttpTestingController;
    const apiUrl = `${environment.serverUrl}/game-map`;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [GameMapService, provideHttpClient(), provideHttpClientTesting()],
        });
        service = TestBed.inject(GameMapService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should return list of GameMapInfo on GET /game-map', () => {
        const mockGames: GameMapInfo[] = [
            {
                id: '1',
                name: 'Game 1',
                description: 'Test game',
                mapSize: MapSize.Size10X10,
                gameType: GameType.Classic,
                isVisible: true,
            },
        ];

        service.getAllGameMaps().subscribe((games) => {
            expect(games).toEqual(mockGames);
        });

        const req = httpMock.expectOne(apiUrl);
        expect(req.request.method).toBe('GET');
        req.flush(mockGames);
    });

    // Edge case (AI-generated comment): empty list to ensure the service
    // accepts no data without errors.
    it('should return empty list on GET /game-map when no data', () => {
        const mockGames: GameMapInfo[] = [];

        service.getAllGameMaps().subscribe((games) => {
            expect(games).toEqual(mockGames);
        });

        const req = httpMock.expectOne(apiUrl);
        expect(req.request.method).toBe('GET');
        req.flush(mockGames);
    });

    it('should get game map by id', () => {
        const mockMap: GameMap = { id: '1', name: 'Test' } as GameMap;

        service.getGameMap('1').subscribe((map) => {
            expect(map).toEqual(mockMap);
        });

        const req = httpMock.expectOne(`${apiUrl}/1`);
        expect(req.request.method).toBe('GET');
        req.flush(mockMap);
    });

    it('should delete game map', () => {
        service.deleteGameMap('1').subscribe();

        const req = httpMock.expectOne(`${apiUrl}/1`);
        expect(req.request.method).toBe('DELETE');
        req.flush(null);
    });

    it('should update visibility', () => {
        service.updateVisibility('1', true).subscribe();

        const req = httpMock.expectOne(`${apiUrl}/1/visibility`);
        expect(req.request.method).toBe('PATCH');
        expect(req.request.body).toEqual({ isVisible: true });
        req.flush(null);
    });

    // Edge case (AI-generated comment): visibility set to false to confirm it is sent correctly.
    it('should update visibility when false', () => {
        service.updateVisibility('1', false).subscribe();

        const req = httpMock.expectOne(`${apiUrl}/1/visibility`);
        expect(req.request.method).toBe('PATCH');
        expect(req.request.body).toEqual({ isVisible: false });
        req.flush(null);
    });
});
