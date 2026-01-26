import { AfterViewInit, Component, DestroyRef, ElementRef, inject, OnDestroy, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EditorService } from '@app/services/editor/editor.service';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Settings } from '@common/interface/settings.interface';

@Component({
    selector: 'app-editor-tile-area',
    imports: [],
    templateUrl: './editor-tile-area.component.html',
    styleUrl: './editor-tile-area.component.scss',
})
export class EditorTileAreaComponent implements AfterViewInit, OnDestroy {
    width: number = 600;
    height: number = 600;

    private editorService = inject(EditorService);
    // Required to do takeUntilDestroyed in ngAfterViewInit
    private destroyRef = inject(DestroyRef);

    @ViewChild('editorCanvas') canvas!: ElementRef<HTMLCanvasElement>;
    private context: CanvasRenderingContext2D | null = null;

    private gridSize: number = 0;
    private tilePixelDimension: number = 0;

    private previousTile: Coordinate = { x: -1, y: -1 };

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

        this.loadTextures().then(() => {
            this.texturesLoaded = true;
            this.draw(this.editorService.getGameMap());

            this.editorService
                .getGameMap$()
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe((gameMap: GameMap) => this.draw(gameMap));
        });
    }

    ngOnDestroy(): void {
        this.terrainTextures.forEach((texture) => texture.remove());
        this.startingPointTexture.remove();
        this.flagTexture.remove();
    }

    private async loadTextures(): Promise<void> {
        const textureMap: { type: TileType; src: string }[] = [
            { type: TileType.EMPTY, src: 'assets/grass.png' },
            { type: TileType.GROUND, src: 'assets/grass.png' },
            { type: TileType.WALL, src: 'assets/brick.png' },
            { type: TileType.DOOR, src: 'assets/closed_door.png' },
            { type: TileType.ICE, src: 'assets/ice.png' },
            { type: TileType.WATER, src: 'assets/water.png' },
        ];

        const loadPromises = textureMap.map(
            ({ type, src }) =>
                new Promise<void>((resolve) => {
                    const img = new Image();
                    img.onload = () => {
                        this.terrainTextures.set(type, img);
                        resolve();
                    };
                    // Would rather display a black tile than stall.
                    img.onerror = () => resolve();
                    img.src = src;
                }),
        );

        loadPromises.push(
            new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => {
                    this.startingPointTexture = img;
                    resolve();
                };
                img.onerror = () => resolve();
                img.src = 'assets/start.png';
            }),
        );

        loadPromises.push(
            new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => {
                    this.flagTexture = img;
                    resolve();
                };
                img.onerror = () => resolve();
                img.src = 'assets/flag.png';
            }),
        );

        await Promise.all(loadPromises);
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
        if (this.context) {
            for (const startPoint of map.startPoints) {
                this.context.drawImage(
                    this.startingPointTexture,
                    startPoint.x * this.tilePixelDimension,
                    startPoint.y * this.tilePixelDimension,
                    this.tilePixelDimension,
                    this.tilePixelDimension,
                );
            }
            for (const flag of map.flags) {
                this.context.drawImage(
                    this.flagTexture,
                    flag.x * this.tilePixelDimension,
                    flag.y * this.tilePixelDimension,
                    this.tilePixelDimension,
                    this.tilePixelDimension,
                );
            }
        }
    }

    handleMouse(event: MouseEvent, isDragging: boolean): void {
        // No buttons pressed
        if (event.buttons === 0) return;

        const isLeftClick = event.buttons === 1;
        const isRightClick = event.buttons === 2 || event.ctrlKey;
        const isShiftDown = event.shiftKey;

        const xPosition = Math.min(Math.max(Math.floor(event.offsetX / this.tilePixelDimension), 0), this.gridSize - 1);
        const yPosition = Math.min(Math.max(Math.floor(event.offsetY / this.tilePixelDimension), 0), this.gridSize - 1);

        const point: Coordinate = { x: xPosition, y: yPosition };

        if (isDragging && this.previousTile.x === point.x && this.previousTile.y === point.y) return;

        this.previousTile = point;

        if (isRightClick) this.editorService.rightClick(point, isShiftDown);
        else if (isLeftClick) this.editorService.leftClick(point, isDragging);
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
