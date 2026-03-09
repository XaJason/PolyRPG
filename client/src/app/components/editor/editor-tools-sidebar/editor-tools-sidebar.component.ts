import { Component, input, output, Signal } from '@angular/core';
import { EditorToolButtonComponent } from '@app/components/editor/editor-tool-button/editor-tool-button.component';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

@Component({
    selector: 'app-editor-tools-sidebar',
    imports: [EditorToolButtonComponent],
    templateUrl: './editor-tools-sidebar.component.html',
    styleUrl: './editor-tools-sidebar.component.scss',
})
export class EditorToolsSidebarComponent {
    readonly terrainTiles = input.required<TerrainTile[]>();
    readonly objectTiles = input.required<ObjectTile[]>();
    readonly defaultMapTerrainType = input.required<MapTerrainType>();

    readonly isTerrainToolActive = input.required<(type: MapTerrainType) => Signal<boolean> | undefined>();
    readonly isObjectToolActive = input.required<(type: MapObjectType) => Signal<boolean> | undefined>();
    readonly getObjectToolRemainingCount = input.required<(type: MapObjectType) => Signal<number> | undefined>();

    readonly terrainToolSelected = output<MapTerrainType>();
    readonly objectToolSelected = output<MapObjectType>();

    protected onTerrainToolSelected(type: MapTerrainType): void {
        this.terrainToolSelected.emit(type);
    }

    protected onObjectToolSelected(type: MapObjectType): void {
        this.objectToolSelected.emit(type);
    }
}
