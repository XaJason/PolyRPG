import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpStatusCode } from '@angular/common/http';
import { GameService } from '@app/services/game.service';
import { NavigationService } from '@app/services/navigation.service';
import { SocketService } from '@app/services/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { of, Subject, throwError } from 'rxjs';
import { AdminPageComponent } from '@app/pages/admin-page/admin-page.component';

describe('AdminPageComponent', () => {
    let component: AdminPageComponent;
    let fixture: ComponentFixture<AdminPageComponent>;
    let gameServiceSpy: jasmine.SpyObj<GameService>;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let socketServiceSpy: jasmine.SpyObj<SocketService>;
    let reloadSubject: Subject<void>;

    const mockGames: GameMapInfo[] = [
        {
            id: '1',
            name: 'Test Game 1',
            description: 'Description 1',
            mapSize: MapSize.Size10X10,
            gameType: GameType.Classic,
            isVisible: true,
            lastModified: new Date(),
        },
        {
            id: '2',
            name: 'Test Game 2',
            description: 'Description 2',
            mapSize: MapSize.Size15X15,
            gameType: GameType.Classic,
            isVisible: false,
            lastModified: new Date(),
        },
    ];

    beforeEach(async () => {
        reloadSubject = new Subject<void>();

        gameServiceSpy = jasmine.createSpyObj('GameService', [
            'getAllGames',
            'fetchImages',
            'deleteGame',
            'updateVisibility',
        ]);

        navigationServiceSpy = jasmine.createSpyObj('NavigationService', [
            'goHome',
            'goToEdit',
            'goToCreate',
        ]);

        socketServiceSpy = jasmine.createSpyObj('SocketService', [], {
            onReloadRequested$: reloadSubject.asObservable(),
        });

        await TestBed.configureTestingModule({
            imports: [AdminPageComponent],
            providers: [
                { provide: GameService, useValue: gameServiceSpy },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: SocketService, useValue: socketServiceSpy },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(AdminPageComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('ngOnInit', () => {
        it('should load games on initialization', () => {
            gameServiceSpy.getAllGames.and.returnValue(of(mockGames));
            
            component.ngOnInit();

            expect(gameServiceSpy.getAllGames).toHaveBeenCalled();
            expect(component.games).toEqual(mockGames);
            expect(gameServiceSpy.fetchImages).toHaveBeenCalledWith(mockGames, component.gameImages);
        });

        it('should subscribe to socket reload requests', () => {
            gameServiceSpy.getAllGames.and.returnValue(of(mockGames));

            component.ngOnInit();
            reloadSubject.next();

            expect(gameServiceSpy.getAllGames).toHaveBeenCalledTimes(2);
            expect(gameServiceSpy.fetchImages).toHaveBeenCalledTimes(2);
        });
    });

    describe('loadGames', () => {
        it('should call getAllGames and fetch images', () => {
            gameServiceSpy.getAllGames.and.returnValue(of(mockGames));

            component.loadGames();

            expect(gameServiceSpy.getAllGames).toHaveBeenCalled();
            expect(component.games).toEqual(mockGames);
            expect(gameServiceSpy.fetchImages).toHaveBeenCalledWith(mockGames, component.gameImages);
        });
    });

    describe('fetchImages', () => {
        it('should clear gameImages and call fetchImages on service', () => {
            component.games = mockGames;
            component.gameImages.set('old-id', 'old-image');

            component.fetchImages();

            expect(component.gameImages.size).toBe(0);
            expect(gameServiceSpy.fetchImages).toHaveBeenCalledWith(mockGames, component.gameImages);
        });
    });

    describe('delete operations', () => {
        it('should delete game and clear pendingDeleteId on confirmDelete', () => {
            gameServiceSpy.deleteGame.and.returnValue(of(void 0));
            component.pendingDeleteId = '1';

            component.confirmDelete('1');

            expect(component.pendingDeleteId).toBe('');
            expect(gameServiceSpy.deleteGame).toHaveBeenCalledWith('1');
        });

        it('should handle NotFound error on confirmDelete', () => {
            const error = { status: HttpStatusCode.NotFound };
            gameServiceSpy.deleteGame.and.returnValue(throwError(() => error));
            gameServiceSpy.getAllGames.and.returnValue(of(mockGames));
            spyOn(window, 'alert');

            component.confirmDelete('1');

            expect(window.alert).toHaveBeenCalledWith(
                'Ce jeu a déjà été supprimé par un autre utilisateur.',
            );
            expect(gameServiceSpy.getAllGames).toHaveBeenCalled();
        });
    });

    describe('toggleVisibility', () => {
        it('should call updateVisibility with opposite visibility value', () => {
            const game = mockGames[0];
            gameServiceSpy.updateVisibility.and.returnValue(of(void 0));

            component.toggleVisibility(game);

            expect(gameServiceSpy.updateVisibility).toHaveBeenCalledWith('1', false);
        });
    });

    describe('handleAlreadyDeletedMap', () => {
        it('should alert when pending delete game is already deleted', () => {
            component.pendingDeleteId = '1';
            spyOn(window, 'alert');

            component['handleAlreadyDeletedMap']([mockGames[1]]);

            expect(window.alert).toHaveBeenCalledWith(
                'Le jeu que vous vouliez supprimer a été supprimé par un autre utilisateur.',
            );
            expect(component.pendingDeleteId).toBe('');
        });

        it('should not alert if pending delete game still exists', () => {
            component.pendingDeleteId = '1';
            spyOn(window, 'alert');

            component['handleAlreadyDeletedMap'](mockGames);

            expect(window.alert).not.toHaveBeenCalled();
            expect(component.pendingDeleteId).toBe('1');
        });
    });

    describe('selection methods', () => {
        it('should select game type', () => {
            component.selectType(GameType.Classic);
            expect(component.selectedType).toBe(GameType.Classic);
        });

        it('should select map size', () => {
            component.selectSize(MapSize.Size15X15);
            expect(component.selectedSize).toBe(MapSize.Size15X15);
        });
    });

    describe('navigation methods', () => {
        it('should navigate to home', () => {
            component.goToHome();
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });

        it('should navigate to create with selected type and size', () => {
            component.selectedType = GameType.Classic;
            component.selectedSize = MapSize.Size15X15;

            component.confirmCreate();

            expect(navigationServiceSpy.goToCreate).toHaveBeenCalledWith(
                GameType.Classic,
                MapSize.Size15X15,
            );
            expect(component.showCreateModal).toBe(false);
        });

        it('should navigate to edit game', () => {
            component.editGame('test-id');
            expect(navigationServiceSpy.goToEdit).toHaveBeenCalledWith('test-id');
        });
    });
});