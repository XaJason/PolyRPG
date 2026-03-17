/**
 * AI-generated: Test structure and cases generated with AI assistance, reviewed and validated.
 *
 * TEST STRATEGY
 *
 * Validation category: Component ↔ Service interaction
 *
 * This file tests the editor tools sidebar component that delegates tile/tool state and selections.
 *
 * Edge cases tested:
 * - Terrain tile retrieval: Tested because the sidebar now owns terrain tile sourcing after the refactor
 * - Object tile retrieval: Tested because the sidebar now owns object tile sourcing after the refactor
 * - Terrain tool selection: Tested to ensure user interactions still delegate to the editor service
 * - Object tool selection: Tested to ensure object tool changes still delegate to the editor service
 */

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { EditorService } from '@app/services/editor/editor.service';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { EditorToolsSidebarComponent } from './editor-tools-sidebar.component';

describe('EditorToolsSidebarComponent', () => {
    let component: EditorToolsSidebarComponent;
    let editorServiceSpy: jasmine.SpyObj<EditorService>;

    const terrainTiles: TerrainTile[] = [
        {
            type: MapTerrainType.Ground,
            textureUrl: 'ground.png',
            name: 'Ground',
            description: 'Ground tile',
        },
    ];

    const objectTiles: ObjectTile[] = [
        {
            type: MapObjectType.StartPoint,
            textureUrl: 'start-point.png',
            name: 'Start Point',
            description: 'Starting position',
            maxInstances: 4,
            tileSize: 1,
        },
    ];

    beforeEach(() => {
        editorServiceSpy = jasmine.createSpyObj('EditorService', [
            'getTerrainTiles',
            'getObjectTiles',
            'getTerrainToolActive',
            'getObjectToolActive',
            'getObjectToolRemainingCount',
            'setActiveTerrainTool',
            'setActiveObjectTool',
        ]);

        editorServiceSpy.getTerrainTiles.and.returnValue(terrainTiles);
        editorServiceSpy.getObjectTiles.and.returnValue(objectTiles);
        editorServiceSpy.getTerrainToolActive.and.returnValue(signal(false));
        editorServiceSpy.getObjectToolActive.and.returnValue(signal(false));
        editorServiceSpy.getObjectToolRemainingCount.and.returnValue(signal(1));

        TestBed.configureTestingModule({
            providers: [EditorToolsSidebarComponent, { provide: EditorService, useValue: editorServiceSpy }],
        });

        component = TestBed.inject(EditorToolsSidebarComponent);
    });

    it('should get terrain tiles from service', () => {
        const tiles = (component as unknown as { terrainTiles: TerrainTile[] }).terrainTiles;

        expect(editorServiceSpy.getTerrainTiles).toHaveBeenCalled();
        expect(tiles).toEqual(terrainTiles);
    });

    it('should get object tiles from service', () => {
        const tiles = (component as unknown as { objectTiles: ObjectTile[] }).objectTiles;

        expect(editorServiceSpy.getObjectTiles).toHaveBeenCalled();
        expect(tiles).toEqual(objectTiles);
    });

    it('should set the active terrain tool through the service', () => {
        (component as unknown as { onTerrainToolSelected(type: MapTerrainType): void }).onTerrainToolSelected(MapTerrainType.Ground);

        expect(editorServiceSpy.setActiveTerrainTool).toHaveBeenCalledWith(MapTerrainType.Ground);
    });

    it('should set the active object tool through the service', () => {
        (component as unknown as { onObjectToolSelected(type: MapObjectType): void }).onObjectToolSelected(MapObjectType.StartPoint);

        expect(editorServiceSpy.setActiveObjectTool).toHaveBeenCalledWith(MapObjectType.StartPoint);
    });
});
