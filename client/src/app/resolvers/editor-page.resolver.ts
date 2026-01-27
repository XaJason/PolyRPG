import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { EditorPageData } from '@app/interfaces/editor/editor-page-data.interface';
import { EditorService } from '@app/services/editor/editor.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { forkJoin, Observable, Observer } from 'rxjs';

// Parameters
const ID_PARAM = 'id';
const GAME_TYPE_PARAM = 'gameType';
const MAP_SIZE_PARAM = 'mapSize';

const INVALID_PARAMS_MESSAGE = "Veuiller indiquer l'ID d'un niveau existant, ou les paramètres de création d'un nouveau niveau.";

export const editorPageResolver: ResolveFn<EditorPageData> = (route: ActivatedRouteSnapshot) => {
    const editorService = inject(EditorService);

    const mapId = route.queryParamMap.get(ID_PARAM) ?? '';
    const gameType: GameType | null = parseEnum(GameType, route.queryParamMap.get(GAME_TYPE_PARAM));
    const mapSize: MapSize | null = parseEnum(MapSize, route.queryParamMap.get(MAP_SIZE_PARAM));

    if (mapId !== '') {
        // Use for forkJoin was recommended by AI as a way to have a single resolver instead of two
        return forkJoin({
            gameMap: editorService.fetchExistingGameMap(mapId),
            settings: editorService.fetchSettings(),
        });
    } else if (gameType !== null && mapSize !== null) {
        editorService.setCreatingNewLevel(true);

        return forkJoin({
            gameMap: editorService.fetchTemplateGameMap(gameType, mapSize),
            settings: editorService.fetchSettings(),
        });
    }

    return new Observable<EditorPageData>((observer: Observer<EditorPageData>) => {
        observer.error(INVALID_PARAMS_MESSAGE);
        observer.complete();
    });
};

// Use of Object.values(object).includes(string) was recommended by AI, but decomposition into a template function was not.
function parseEnum<T>(enumObject: object, value: string | null): T | null {
    if (value === null) return null;
    return Object.values(enumObject).includes(value as T) ? (value as T) : null;
}
