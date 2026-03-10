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
    public readonly terrainTiles = input.required<TerrainTile[]>();
    public readonly objectTiles = input.required<ObjectTile[]>();
    public readonly defaultMapTerrainType = input.required<MapTerrainType>();

    public readonly isTerrainToolActive = input.required<(type: MapTerrainType) => Signal<boolean> | undefined>();
    public readonly isObjectToolActive = input.required<(type: MapObjectType) => Signal<boolean> | undefined>();
    public readonly getObjectToolRemainingCount = input.required<(type: MapObjectType) => Signal<number> | undefined>();

    public readonly terrainToolSelected = output<MapTerrainType>();
    public readonly objectToolSelected = output<MapObjectType>();

    protected onTerrainToolSelected(type: MapTerrainType): void {
        this.terrainToolSelected.emit(type);
    }

    protected onObjectToolSelected(type: MapObjectType): void {
        this.objectToolSelected.emit(type);
    }
}
