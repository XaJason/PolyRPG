import { Component, inject, Signal } from '@angular/core';
import { EditorToolButtonComponent } from '@app/components/editor/editor-tool-button/editor-tool-button.component';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { EditorService } from '@app/services/editor/editor.service';
import { DEFAULT_TILE_TYPE } from '@common/common.constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

@Component({
    selector: 'app-editor-tools-sidebar',
    imports: [EditorToolButtonComponent],
    templateUrl: './editor-tools-sidebar.component.html',
    styleUrl: './editor-tools-sidebar.component.scss',
})
export class EditorToolsSidebarComponent {
    private readonly editorService = inject(EditorService);

    protected defaultMapTerrainType = DEFAULT_TILE_TYPE;

    protected onTerrainToolSelected(type: MapTerrainType): void {
        this.editorService.setActiveTerrainTool(type);
    }

    protected onObjectToolSelected(type: MapObjectType): void {
        this.editorService.setActiveObjectTool(type);
    }

    protected get terrainTiles(): TerrainTile[] {
        return this.editorService.getTerrainTiles();
    }

    protected get objectTiles(): ObjectTile[] {
        return this.editorService.getObjectTiles();
    }

    protected isTerrainToolActive(type: MapTerrainType): Signal<boolean> | undefined {
        return this.editorService.getTerrainToolActive(type);
    }

    protected isObjectToolActive(type: MapObjectType): Signal<boolean> | undefined {
        return this.editorService.getObjectToolActive(type);
    }

    protected getObjectToolRemainingCount(type: MapObjectType): Signal<number> | undefined {
        return this.editorService.getObjectToolRemainingCount(type);
    }
}
