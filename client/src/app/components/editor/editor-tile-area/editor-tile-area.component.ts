import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, inject, input, viewChild, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IMPOSSIBLE_PLACEMENT_MESSAGE, TEXTURE_LOAD_ERROR_MESSAGE } from '@app/constants/editor.constants';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { MouseButton } from '@app/enums/mouse-button.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { MouseButtonState } from '@app/interfaces/editor/mouse-button-state.interface';
import { EditorService } from '@app/services/editor/editor.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { loadImage } from '@app/utils/image.utils';
import { PREVIEW_IMAGE_CONFIG } from '@common/common.constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Tile } from '@common/interface/tile.interface';
import { fromEvent } from 'rxjs';

@Component({
    selector: 'app-editor-tile-area',
    templateUrl: './editor-tile-area.component.html',
    styleUrl: './editor-tile-area.component.scss',
})
export class EditorTileAreaComponent implements AfterViewInit {
    readonly hoverInfoDestination = input<WritableSignal<string> | undefined>();

    // Required to do takeUntilDestroyed in ngAfterViewInit
    private destroyRef = inject(DestroyRef);
    private document = inject(DOCUMENT);
    private editorService = inject(EditorService);
    private notificationService = inject(NotificationService);

    readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('editorCanvas');
    private context: CanvasRenderingContext2D | null = null;

    private gridSize: number = 0;
    private tilePixelDimension: number = 0;

    private previousHoveredOverTile: Coordinate | null = null;
    private previousTile: Coordinate | null = null;
    private dragStartedInCanvas: boolean = false;

    private terrainTiles: TerrainTile[] | null = null;
    private objectTiles: ObjectTile[] | null = null;

    // Textures
    private terrainTextures: Map<MapTerrainType, HTMLImageElement> = new Map();
    private objectTextures: Map<MapObjectType, HTMLImageElement> = new Map();
    private texturesLoaded = false;

    private hasAlternateTerrainTexture(tile: TerrainTile): tile is TerrainTile & { alternateType: MapTerrainType; alternateTextureUrl: string } {
        return 'alternateType' in tile && 'alternateTextureUrl' in tile;
    }

    ngAfterViewInit(): void {
        this.context = this.canvas().nativeElement.getContext('2d');

        this.gridSize = this.editorService.getMapConfig().size;

        this.loadTextures()
            .then(() => this.onTexturesLoaded())
            .catch(() => {
                this.onTexturesLoadError();
            });

        fromEvent(window, 'resize')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.onResize();
            });

        fromEvent(window, 'mouseup')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                this.previousTile = null;
                this.dragStartedInCanvas = false;
            });

        this.destroyRef.onDestroy(() => this.destroyTextures());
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
            ...this.getTerrainTiles().map(async (tile: TerrainTile) => {
                const image = await loadImage(tile.textureUrl);
                this.terrainTextures.set(tile.type, image);
            }),
        );

        loadPromises.push(
            ...this.getTerrainTiles()
                .filter((tile: TerrainTile) => this.hasAlternateTerrainTexture(tile))
                .map(async (tile) => {
                    const image = await loadImage(tile.alternateTextureUrl);
                    this.terrainTextures.set(tile.alternateType, image);
                }),
        );

        loadPromises.push(
            ...this.getObjectTiles().map(async (tile) => {
                const image = await loadImage(tile.textureUrl);
                this.objectTextures.set(tile.type, image);
            }),
        );

        await Promise.all(loadPromises);
    }

    private onTexturesLoaded() {
        this.texturesLoaded = true;
        this.updateCanvasMetrics();
        this.drawCanvas(this.editorService.getGameMap());

        const gameMap$ = this.editorService.gameMap$;
        gameMap$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((gameMap: GameMap) => this.drawCanvas(gameMap));
    }

    private onResize(): void {
        this.updateCanvasMetrics();
        this.drawCanvas(this.editorService.getGameMap());
    }

    // AI Declaration: AI assisted code used to properly scale canvas on resize
    private updateCanvasMetrics(): void {
        if (!this.context) return;

        const clientRect = this.canvas().nativeElement.getBoundingClientRect();
        const devicePixelRatio = window.devicePixelRatio || 1;

        const canvasWidth = Math.max(1, Math.floor(clientRect.width * devicePixelRatio));
        const canvasHeight = Math.max(1, Math.floor(clientRect.height * devicePixelRatio));

        this.canvas().nativeElement.width = canvasWidth;
        this.canvas().nativeElement.height = canvasHeight;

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

                if (this.context === null || !texture) return;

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
                if (tile.object.origin) {
                    if (tile.object.origin.x !== x || tile.object.origin.y !== y) return;
                }
                const type = tile.object.type;
                const texture = this.objectTextures.get(type);
                const tileSize = this.getObjectTiles().find((objTile) => objTile.type === type)?.tileSize || 1;

                if (!texture) return;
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
        if (event.buttons === 0 || !this.dragStartedInCanvas) return;

        const point = this.getMapCoordinate(event);
        const mouseButtonState = this.getMouseButtons(event);
        this.onTilePlacementResult(this.editorService.handleDrag(point, mouseButtonState, true));
        this.previousTile = point;
        this.previousHoveredOverTile = null;
    }

    onMouseLeave(event: MouseEvent): void {
        this.hoverInfoDestination()?.set('');
        this.previousHoveredOverTile = null;
        if (event.buttons === 0 || !this.previousTile || !this.dragStartedInCanvas) {
            this.previousTile = null;
            return;
        }

        const exitPoint = this.getMapCoordinate(event);
        const tilesToProcess = this.getLineCoordinates(this.previousTile, exitPoint);
        const mouseButtonState = this.getMouseButtons(event);
        tilesToProcess.forEach((tile) => {
            this.onTilePlacementResult(this.editorService.handleDrag(tile, mouseButtonState, true));
        });

        this.previousTile = null;
    }

    private updateInfoDescription(position: Coordinate) {
        const isOverSameTile = this.previousHoveredOverTile?.x === position.x && this.previousHoveredOverTile.y === position.y;
        if (isOverSameTile) return;

        this.previousHoveredOverTile = position;

        let description = '';
        const currentTile = this.editorService.getGameMap().tiles[position.y][position.x];
        if (currentTile.object) {
            const objectTile = this.getObjectTiles().find((tile) => tile.type === currentTile.object?.type);
            if (objectTile) description = objectTile.description;
        }

        this.hoverInfoDestination()?.set(description);
    }

    protected handleMouse(event: MouseEvent, isDragging: boolean): void {
        const currentTile = this.getMapCoordinate(event);
        this.updateInfoDescription(currentTile);

        if (isDragging && !this.isValidDragOperation(event)) return;

        const mouseButtonState = this.getMouseButtons(event);

        if (this.isInitialClick(isDragging)) {
            this.handleInitialClick(currentTile, mouseButtonState, isDragging);
        } else {
            this.handleDragOperation(currentTile, mouseButtonState);
        }
    }

    private isValidDragOperation(event: MouseEvent): boolean {
        return event.buttons !== 0 && this.dragStartedInCanvas;
    }

    private isInitialClick(isDragging: boolean): boolean {
        return !isDragging || this.previousTile === null;
    }

    private handleInitialClick(tile: Coordinate, mouseButtonState: MouseButtonState, isDragging: boolean): void {
        if (!isDragging) {
            this.dragStartedInCanvas = true;
        }
        this.processAndEmitTilePlacement(tile, mouseButtonState, isDragging);
        this.previousTile = tile;
    }

    private handleDragOperation(currentTile: Coordinate, mouseButtonState: MouseButtonState): void {
        if (!this.previousTile) return;

        const tilesToProcess = this.getLineCoordinates(this.previousTile, currentTile);
        tilesToProcess.forEach((tile) => this.processAndEmitTilePlacement(tile, mouseButtonState, true));
        this.previousTile = currentTile;
    }

    private processAndEmitTilePlacement(tile: Coordinate, mouseButtonState: MouseButtonState, isDragging: boolean): void {
        const result = this.editorService.handleDrag(tile, mouseButtonState, isDragging);
        this.onTilePlacementResult(result);
    }

    private getMouseButtons(event: MouseEvent): MouseButtonState {
        /* eslint-disable no-bitwise -- bitwise operations facilitate the detection of pressed mouse buttons*/
        return {
            isLeftClickDown: (event.buttons & MouseButton.Left) !== 0,
            isRightClickDown: (event.buttons & MouseButton.Right) !== 0 || event.ctrlKey,
            isShiftDown: event.shiftKey,
        };
        /* eslint-enable no-bitwise */
    }

    protected onTilePlacementResult(result: ToolResult): void {
        if (result === ToolResult.Impossible) {
            this.notificationService.showIfUnique(IMPOSSIBLE_PLACEMENT_MESSAGE);
        } else {
            this.notificationService.dismissAll();
        }
    }

    protected onTexturesLoadError(): void {
        this.notificationService.show(TEXTURE_LOAD_ERROR_MESSAGE);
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
            if (x0 !== start.x || y0 !== start.y) coordinates.push({ x: x0, y: y0 });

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

    async createMapPreviewFile(): Promise<File> {
        const scaledCanvas = this.document.createElement('canvas');
        scaledCanvas.width = PREVIEW_IMAGE_CONFIG.resolution;
        scaledCanvas.height = PREVIEW_IMAGE_CONFIG.resolution;

        const scaledContext = scaledCanvas.getContext('2d');

        if (scaledContext) {
            scaledContext.imageSmoothingEnabled = true;
            scaledContext.drawImage(this.canvas().nativeElement, 0, 0, scaledCanvas.width, scaledCanvas.height);
        }

        const previewBlob = await this.createPreviewBlob(scaledCanvas);
        scaledCanvas.remove();

        return new File([previewBlob], 'map-preview.webp', { type: PREVIEW_IMAGE_CONFIG.type });
    }

    private createPreviewBlob(canvas: HTMLCanvasElement): Promise<Blob> {
        return new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (blob) {
                    resolve(blob);
                    return;
                }

                reject(new Error("Impossible de générer l'image de prévisualisation."));
            }, PREVIEW_IMAGE_CONFIG.type, PREVIEW_IMAGE_CONFIG.quality);
        });
    }
}
