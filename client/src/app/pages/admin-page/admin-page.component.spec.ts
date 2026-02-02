import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminPageComponent } from './admin-page.component';
import { NavigationService } from '@app/services/navigation.service';
import { GameService } from '@app/services/game.service';
import { SocketService } from '@app/services/socket.service';
import { of, Subject } from 'rxjs';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';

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
            mapSize: MapSize.SIZE_10X10,
            gameType: GameType.CLASSIC,
            isVisible: true,
            lastModified: new Date(),
        },
        {
            id: '2',
            name: 'Test Game 2',
            description: 'Description 2',
            mapSize: MapSize.SIZE_15X15,
            gameType: GameType.CLASSIC,
            isVisible: false,
            lastModified: new Date(),
        },
    ];

    beforeEach(async () => {
        reloadSubject = new Subject<void>();

        gameServiceSpy = jasmine.createSpyObj('GameService', [
            'getAllGames',
            'getMapPreview',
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
            gameServiceSpy.getMapPreview.and.returnValue(
                of({ previewImage: 'data:image/png;base64,test' } as any)
            );

            component.ngOnInit();

            expect(gameServiceSpy.getAllGames).toHaveBeenCalled();
            expect(component.games).toEqual(mockGames);
        });

        it('should subscribe to socket reload requests', () => {
            gameServiceSpy.getAllGames.and.returnValue(of(mockGames));
            gameServiceSpy.getMapPreview.and.returnValue(of({ previewImage: 'test' } as any));

            component.ngOnInit();

            reloadSubject.next();

            expect(gameServiceSpy.getAllGames).toHaveBeenCalledTimes(2);
        });
    });

    describe('loadGames', () => {
        it('should call getAllGames and fetch images', () => {
            gameServiceSpy.getAllGames.and.returnValue(of(mockGames));
            gameServiceSpy.getMapPreview.and.returnValue(
                of({ previewImage: 'data:image/png;base64,test' } as any)
            );

            component.loadGames();

            expect(gameServiceSpy.getAllGames).toHaveBeenCalled();
            expect(gameServiceSpy.getMapPreview).toHaveBeenCalledTimes(2);
        });
    });

    describe('fetchImages', () => {
        it('should fetch preview images for all games', () => {
            component.games = mockGames;
            gameServiceSpy.getMapPreview.and.returnValue(
                of({ previewImage: 'data:image/png;base64,test' } as any)
            );

            component.fetchImages();

            expect(gameServiceSpy.getMapPreview).toHaveBeenCalledWith('1');
            expect(gameServiceSpy.getMapPreview).toHaveBeenCalledWith('2');
            expect(component.gameImages['1']).toBe('data:image/png;base64,test');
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
                'Le jeu que vous vouliez supprimer a été supprimé par un autre utilisateur.'
            );
            expect(component.pendingDeleteId).toBe('');
        });
    });

    describe('navigation methods', () => {
        it('should navigate to home', () => {
            component.goToHome();
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });

        it('should navigate to create with selected type and size', () => {
            component.selectedType = GameType.CLASSIC;
            component.selectedSize = MapSize.SIZE_15X15;

            component.confirmCreate();

            expect(navigationServiceSpy.goToCreate).toHaveBeenCalledWith(
                GameType.CLASSIC,
                MapSize.SIZE_15X15
            );
        });
    });

    describe('modal management', () => {
        it('should open create modal', () => {
            component.openCreateModal();
            expect(component.showCreateModal).toBe(true);
        });
    });

    describe('selection methods', () => {
        it('should select game type', () => {
            component.selectType(GameType.CLASSIC);
            expect(component.selectedType).toBe(GameType.CLASSIC);
        });

        it('should select map size', () => {
            component.selectSize(MapSize.SIZE_15X15);
            expect(component.selectedSize).toBe(MapSize.SIZE_15X15);
        });
    });
});