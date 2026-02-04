import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { GameService } from './game.service';
import { GameMap, GameMapInfo } from '@common/interface/game-map.interface';
import { environment } from '@env/environment';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';

describe('GameService', () => {
    let service: GameService;
    let httpMock: HttpTestingController;
    const apiUrl = `${environment.serverUrl}/game-map`;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                GameService,
                provideHttpClient(),
                provideHttpClientTesting(),
            ],
        });
        service = TestBed.inject(GameService);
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

        service.getAllGames().subscribe(games => {
            expect(games).toEqual(mockGames);
        });

        const req = httpMock.expectOne(apiUrl);
        expect(req.request.method).toBe('GET');
        req.flush(mockGames);
    });

    it('should get game map by id', () => {
        const mockMap: GameMap = { id: '1', name: 'Test' } as GameMap;

        service.getGameMap('1').subscribe(map => {
            expect(map).toEqual(mockMap);
        });

        const req = httpMock.expectOne(`${apiUrl}/1`);
        expect(req.request.method).toBe('GET');
        req.flush(mockMap);
    });

    it('should delete game', () => {
        service.deleteGame('1').subscribe();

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
});