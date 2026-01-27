import { AfterViewInit, Component, DestroyRef, ElementRef, inject, OnDestroy, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EditorService } from '@app/services/editor/editor.service';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Settings } from '@common/interface/settings.interface';

const WIDTH = 800;
const HEIGHT = 800;

const TERRAIN_TEXTURES: { type: TileType; src: string }[] = [
    { type: TileType.EMPTY, src: 'assets/grass.png' },
    { type: TileType.GROUND, src: 'assets/grass.png' },
    { type: TileType.WALL, src: 'assets/brick.png' },
    { type: TileType.DOOR, src: 'assets/closed_door.png' },
    { type: TileType.ICE, src: 'assets/ice.png' },
    { type: TileType.WATER, src: 'assets/water.png' },
];
const START_POINT_TEXTURE = 'assets/start.png';
const FLAG_TEXTURE = 'assets/flag.png';

@Component({
    selector: 'app-editor-tile-area',
    imports: [],
    templateUrl: './editor-tile-area.component.html',
    styleUrl: './editor-tile-area.component.scss',
})
export class EditorTileAreaComponent implements AfterViewInit, OnDestroy {
    protected readonly width = WIDTH;
    protected readonly height = HEIGHT;

    // Required to do takeUntilDestroyed in ngAfterViewInit
    private destroyRef = inject(DestroyRef);
    private editorService = inject(EditorService);

    @ViewChild('editorCanvas') canvas!: ElementRef<HTMLCanvasElement>;
    private context: CanvasRenderingContext2D | null = null;

    private gridSize: number = 0;
    private tilePixelDimension: number = 0;

    private previousTile: Coordinate = { x: -1, y: -1 };

    // Textures
    private terrainTextures: Map<TileType, HTMLImageElement> = new Map();
    private startingPointTexture: HTMLImageElement;
    private flagTexture: HTMLImageElement;
    private texturesLoaded = false;

    private settings: Settings;

    ngAfterViewInit(): void {
        this.context = this.canvas.nativeElement.getContext('2d');

        const initialGameMap = this.editorService.getGameMap();
        this.settings = this.editorService.getSettings();

        this.gridSize = this.settings.mapSize[initialGameMap.mapSize].size;
        this.tilePixelDimension = this.width / this.gridSize;

        this.loadTextures().then(() => this.onTexturesLoaded());
    }

    ngOnDestroy(): void {
        this.destroyTextures();
    }

    private destroyTextures() {
        this.terrainTextures.forEach((texture) => texture.remove());
        this.startingPointTexture.remove();
        this.flagTexture.remove();
    }

    private async loadTextures(): Promise<void> {
        const loadPromises = TERRAIN_TEXTURES.map(
            ({ type, src }) =>
                new Promise<void>((resolve) => {
                    const image = new Image();
                    image.onload = () => {
                        this.terrainTextures.set(type, image);
                        resolve();
                    };
                    // Would rather display a black tile than stall.
                    image.onerror = () => resolve();
                    image.src = src;
                }),
        );

        loadPromises.push(
            new Promise<void>((resolve) => {
                const image = new Image();
                image.onload = () => {
                    this.startingPointTexture = image;
                    resolve();
                };
                image.onerror = () => resolve();
                image.src = START_POINT_TEXTURE;
            }),
        );

        loadPromises.push(
            new Promise<void>((resolve) => {
                const image = new Image();
                image.onload = () => {
                    this.flagTexture = image;
                    resolve();
                };
                image.onerror = () => resolve();
                image.src = FLAG_TEXTURE;
            }),
        );

        await Promise.all(loadPromises);
    }

    private onTexturesLoaded() {
        this.texturesLoaded = true;
        this.draw(this.editorService.getGameMap());

        this.editorService
            .getGameMap$()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((gameMap: GameMap) => this.draw(gameMap));
    }

    private draw(gameMap: GameMap): void {
        if (!this.context || !this.texturesLoaded) return;

        this.drawTerrain(gameMap);
        this.drawObjects(gameMap);
    }

    private drawTerrain(gameMap: GameMap): void {
        const tiles: number[][] = gameMap.tiles;

        for (let i = 0; i < tiles.length; i++) {
            for (let j = 0; j < tiles[0].length; j++) {
                const tile: TileType = tiles[i][j];
                const texture = this.terrainTextures.get(tile);

                if (this.context && texture) {
                    this.context.drawImage(
                        texture,
                        j * this.tilePixelDimension,
                        i * this.tilePixelDimension,
                        this.tilePixelDimension,
                        this.tilePixelDimension,
                    );
                }
            }
        }
    }

    private drawObjects(map: GameMap): void {
        this.drawObject(map.startPoints, this.startingPointTexture);
        this.drawObject(map.flags, this.flagTexture);
    }

    private drawObject(objects: Coordinate[], texture: HTMLImageElement) {
        objects.forEach((object) => {
            if (this.context) {
                this.context.drawImage(
                    texture,
                    object.x * this.tilePixelDimension,
                    object.y * this.tilePixelDimension,
                    this.tilePixelDimension,
                    this.tilePixelDimension,
                );
            }
        });
    }

    private draggingOverSameTile(point: Coordinate, isDragging: boolean) {
        return isDragging && this.previousTile.x === point.x && this.previousTile.y === point.y;
    }

    private getMapCoordinate(event: MouseEvent): Coordinate {
        return {
            x: Math.min(Math.max(Math.floor(event.offsetX / this.tilePixelDimension), 0), this.gridSize - 1),
            y: Math.min(Math.max(Math.floor(event.offsetY / this.tilePixelDimension), 0), this.gridSize - 1),
        };
    }

    protected handleMouse(event: MouseEvent, isDragging: boolean): void {
        // No buttons pressed
        if (event.buttons === 0) return;

        const isLeftClickDown = event.buttons === 1;
        const isRightClickDown = event.buttons === 2 || event.ctrlKey;
        const isShiftDown = event.shiftKey;

        const point: Coordinate = this.getMapCoordinate(event);

        if (this.draggingOverSameTile(point, isDragging)) return;

        this.previousTile = point;

        if (isRightClickDown) this.editorService.rightClick(point, isShiftDown);
        else if (isLeftClickDown) this.editorService.leftClick(point, isDragging);
    }

    getPreviewImage(): string {
        const scaledCanvas = document.createElement('canvas');
        scaledCanvas.width = this.settings.preview.size;
        scaledCanvas.height = this.settings.preview.size;

        const scaledContext = scaledCanvas.getContext('2d');

        if (scaledContext) {
            scaledContext.imageSmoothingEnabled = true;
            scaledContext.drawImage(this.canvas.nativeElement, 0, 0, scaledCanvas.width, scaledCanvas.height);
        }

        const base64Image = scaledCanvas.toDataURL(this.settings.preview.type, this.settings.preview.quality);
        scaledCanvas.remove();

        return base64Image;
    }
}
