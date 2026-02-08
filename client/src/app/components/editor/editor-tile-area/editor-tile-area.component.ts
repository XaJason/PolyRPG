import { AfterViewInit, Component, DestroyRef, ElementRef, inject, OnDestroy, output, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles';
import { MouseButtonState } from '@app/interfaces/editor/mouse-button-state.interface';
import { EditorService } from '@app/services/editor.service';
import { PREVIEW_IMAGE_CONFIG } from '@common/constants';
import { MapObjectType } from '@common/enum/map-object-type.enums';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Tile } from '@common/interface/tile.interface';
import { fromEvent } from 'rxjs/internal/observable/fromEvent';

const mouseButtons = {
    left: 1,
    right: 2,
    middle: 4,
    back: 8,
    forward: 16,
} as const;

@Component({
    selector: 'app-editor-tile-area',
    templateUrl: './editor-tile-area.component.html',
    styleUrl: './editor-tile-area.component.scss',
})
export class EditorTileAreaComponent implements AfterViewInit, OnDestroy {
    tilePlacementResult = output<ToolResult>();

    // Required to do takeUntilDestroyed in ngAfterViewInit
    private destroyRef = inject(DestroyRef);
    private editorService = inject(EditorService);

    @ViewChild('editorCanvas') canvas!: ElementRef<HTMLCanvasElement>;
    private context: CanvasRenderingContext2D | null = null;

    private gridSize: number = 0;
    private tilePixelDimension: number = 0;

    private previousTile: Coordinate | null = null;

    private terrainTiles: TerrainTile[] | null = null;
    private objectTiles: ObjectTile[] | null = null;

    // Textures
    private terrainTextures: Map<MapTerrainType, HTMLImageElement> = new Map();
    private objectTextures: Map<MapObjectType, HTMLImageElement> = new Map();
    private texturesLoaded = false;

    ngAfterViewInit(): void {
        this.context = this.canvas.nativeElement.getContext('2d');

        this.gridSize = this.editorService.getMapConfig().size;

        this.loadTextures().then(() => this.onTexturesLoaded());

        fromEvent(window, 'resize')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.onResize();
            });

        fromEvent(window, 'mouseup')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.previousTile = null;
            });
    }

    ngOnDestroy(): void {
        this.destroyTextures();
    }

    private getTerrainTiles(): TerrainTile[] {
        if (!this.terrainTiles) this.terrainTiles = this.editorService.getTerrainTiles();
        return this.terrainTiles;
    }

    private getObjectTiles(): ObjectTile[] {
        if (!this.objectTiles) this.objectTiles = this.editorService.getObjectTiles();
        return this.objectTiles;
    }

    private destroyTextures() {
        this.terrainTextures.forEach((texture) => texture.remove());
        this.objectTextures.forEach((texture) => texture.remove());
    }

    private async loadTextures(): Promise<void> {
        const loadPromises: Promise<void>[] = [];

        loadPromises.push(
            ...this.getTerrainTiles().map(
                (tile: TerrainTile) =>
                    new Promise<void>((resolve) => {
                        const image = new Image();
                        image.onload = () => {
                            this.terrainTextures.set(tile.type, image);
                            resolve();
                        };
                        image.onerror = () => resolve();
                        image.src = tile.textureUrl;
                    }),
            ),
        );

        loadPromises.push(
            ...this.getTerrainTiles()
                .filter((tile: TerrainTile) => tile.alternateType !== undefined && tile.alternateTextureUrl !== undefined)
                .map(
                    (tile: TerrainTile) =>
                        new Promise<void>((resolve) => {
                            const image = new Image();
                            image.onload = () => {
                                if (tile.alternateType) this.terrainTextures.set(tile.alternateType, image);
                                resolve();
                            };
                            image.onerror = () => resolve();
                            if (tile.alternateTextureUrl) image.src = tile.alternateTextureUrl;
                        }),
                ),
        );

        loadPromises.push(
            ...this.getObjectTiles().map(
                (tile) =>
                    new Promise<void>((resolve) => {
                        const image = new Image();
                        image.onload = () => {
                            this.objectTextures.set(tile.type, image);
                            resolve();
                        };
                        image.onerror = () => resolve();
                        image.src = tile.textureUrl;
                    }),
            ),
        );

        await Promise.all(loadPromises);
    }

    private onTexturesLoaded() {
        this.texturesLoaded = true;
        this.updateCanvasMetrics();
        this.drawCanvas(this.editorService.getGameMap());

        this.editorService.gameMap$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((gameMap: GameMap) => this.drawCanvas(gameMap));
    }

    onResize(): void {
        this.updateCanvasMetrics();
        this.drawCanvas(this.editorService.getGameMap());
    }

    // AI Declaration: AI assisted code used to properly scale canvas on resize
    private updateCanvasMetrics(): void {
        if (!this.context) return;

        const clientRect = this.canvas.nativeElement.getBoundingClientRect();
        const devicePixelRatio = window.devicePixelRatio || 1;

        const canvasWidth = Math.max(1, Math.floor(clientRect.width * devicePixelRatio));
        const canvasHeight = Math.max(1, Math.floor(clientRect.height * devicePixelRatio));

        this.canvas.nativeElement.width = canvasWidth;
        this.canvas.nativeElement.height = canvasHeight;

        this.context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);

        this.tilePixelDimension = clientRect.width / this.gridSize;
    }

    private drawCanvas(gameMap: GameMap): void {
        if (!this.context || !this.texturesLoaded) return;

        this.drawTerrain(gameMap.tiles);
        this.drawObjects(gameMap.tiles);
    }

    private drawTerrain(tiles: Tile[][]): void {
        tiles.forEach((row, y) => {
            row.forEach((tile, x) => {
                const tileType: MapTerrainType = tile.terrainType;
                const texture = this.terrainTextures.get(tileType);

                if (this.context === null || texture === undefined) return;

                this.context.drawImage(
                    texture,
                    Math.floor(x * this.tilePixelDimension),
                    Math.floor(y * this.tilePixelDimension),
                    Math.ceil(this.tilePixelDimension),
                    Math.ceil(this.tilePixelDimension),
                );
            });
        });
    }

    private drawObjects(tiles: Tile[][]): void {
        tiles.forEach((row, y) => {
            row.forEach((tile, x) => {
                if (!tile.object) return;
                const type = tile.object.type;
                const texture = this.objectTextures.get(type);
                const tileSize = this.getObjectTiles().find((objTile) => objTile.type === type)?.tileSize || 1;

                if (texture === undefined) return;
                if (this.context === null) return;

                this.context.drawImage(
                    texture,
                    Math.floor(x * this.tilePixelDimension),
                    Math.floor(y * this.tilePixelDimension),
                    Math.ceil(this.tilePixelDimension * tileSize),
                    Math.ceil(this.tilePixelDimension * tileSize),
                );
            });
        });
    }

    onMouseEnter(event: MouseEvent): void {
        if (event.buttons === 0) return;

        const point = this.getMapCoordinate(event);
        const mouseButtonState = this.getMouseButtons(event);
        this.tilePlacementResult.emit(this.editorService.handleDrag(point, mouseButtonState, true));
        this.previousTile = point;
    }

    onMouseLeave(event: MouseEvent): void {
        if (event.buttons === 0 || !this.previousTile) {
            this.previousTile = null;
            return;
        }

        const exitPoint = this.getMapCoordinate(event);
        const tilesToProcess = this.getLineCoordinates(this.previousTile, exitPoint);
        const mouseButtonState = this.getMouseButtons(event);
        tilesToProcess.forEach((tile) => {
            this.tilePlacementResult.emit(this.editorService.handleDrag(tile, mouseButtonState, true));
        });

        this.previousTile = null;
    }

    protected handleMouse(event: MouseEvent, isDragging: boolean): void {
        // No buttons pressed
        if (event.buttons === 0) return;

        const mouseButtonState = this.getMouseButtons(event);
        const point = this.getMapCoordinate(event);

        // For dragging, interpolate between previous and current tile
        if (isDragging && this.previousTile !== null) {
            const tilesToProcess = this.getLineCoordinates(this.previousTile, point);

            tilesToProcess.forEach((tile) => {
                this.tilePlacementResult.emit(this.editorService.handleDrag(tile, mouseButtonState, isDragging));
            });
        } else {
            // First click or not dragging
            this.tilePlacementResult.emit(this.editorService.handleDrag(point, mouseButtonState, isDragging));
        }

        this.previousTile = point;
    }

    private getMouseButtons(event: MouseEvent): MouseButtonState {
        /* eslint-disable no-bitwise -- bitwise operations facilitate the detection of pressed mouse buttons*/
        return {
            isLeftClickDown: (event.buttons & mouseButtons.left) !== 0,
            isRightClickDown: (event.buttons & mouseButtons.right) !== 0 || event.ctrlKey,
            isShiftDown: event.shiftKey,
        };
        /* eslint-enable no-bitwise */
    }

    // AI Declaration: Function generated with Google Antigravity Agent (Gemini 3 Pro High)
    // Bresenham's line algorithm to get all coordinates between two points
    private getLineCoordinates(start: Coordinate, end: Coordinate): Coordinate[] {
        const coordinates: Coordinate[] = [];

        let x0 = start.x;
        let y0 = start.y;
        const x1 = end.x;
        const y1 = end.y;

        const dx = Math.abs(x1 - x0);
        const dy = Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1;
        const sy = y0 < y1 ? 1 : -1;
        let err = dx - dy;

        while (true) {
            // Skip the first coordinate if it matches the previous tile (already processed)
            if (x0 !== start.x || y0 !== start.y) {
                coordinates.push({ x: x0, y: y0 });
            }

            if (x0 === x1 && y0 === y1) break;

            const e2 = 2 * err;
            if (e2 > -dy) {
                err -= dy;
                x0 += sx;
            }
            if (e2 < dx) {
                err += dx;
                y0 += sy;
            }
        }

        return coordinates;
    }

    private getMapCoordinate(event: MouseEvent): Coordinate {
        return {
            x: Math.min(Math.max(Math.floor(event.offsetX / this.tilePixelDimension), 0), this.gridSize - 1),
            y: Math.min(Math.max(Math.floor(event.offsetY / this.tilePixelDimension), 0), this.gridSize - 1),
        };
    }

    protected isAnyToolActive(): boolean {
        return this.editorService.isAnyToolActive();
    }

    createMapPreviewImage(): string {
        const scaledCanvas = document.createElement('canvas');
        scaledCanvas.width = PREVIEW_IMAGE_CONFIG.resolution;
        scaledCanvas.height = PREVIEW_IMAGE_CONFIG.resolution;

        const scaledContext = scaledCanvas.getContext('2d');

        if (scaledContext) {
            scaledContext.imageSmoothingEnabled = true;
            scaledContext.drawImage(this.canvas.nativeElement, 0, 0, scaledCanvas.width, scaledCanvas.height);
        }

        const base64Image = scaledCanvas.toDataURL(PREVIEW_IMAGE_CONFIG.type, PREVIEW_IMAGE_CONFIG.quality);
        scaledCanvas.remove();

        return base64Image;
    }
}
