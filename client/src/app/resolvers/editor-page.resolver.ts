import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { EditorService } from '@app/services/editor/editor.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable, Observer } from 'rxjs';

// Parameters
const ID_PARAM = 'id';
const GAME_TYPE_PARAM = 'gameType';
const MAP_SIZE_PARAM = 'mapSize';

const INVALID_PARAMS_MESSAGE = "Veuiller indiquer l'ID d'un niveau existant, ou les paramètres de création d'un nouveau niveau.";

export const editorPageResolver: ResolveFn<GameMap> = (route: ActivatedRouteSnapshot) => {
    const editorService = inject(EditorService);

    const mapId = route.queryParamMap.get(ID_PARAM) ?? '';
    const gameType: GameType | null = parseEnum(GameType, route.queryParamMap.get(GAME_TYPE_PARAM));
    const mapSize: MapSize | null = parseEnum(MapSize, route.queryParamMap.get(MAP_SIZE_PARAM));

    if (mapId !== '') {
        return editorService.fetchExistingGameMap(mapId);
    } else if (gameType !== null && mapSize !== null) {
        editorService.setCreatingNewLevel(true);

        return editorService.fetchTemplateGameMap(gameType, mapSize);
    }

    return new Observable<GameMap>((observer: Observer<GameMap>) => {
        observer.error(INVALID_PARAMS_MESSAGE);
        observer.complete();
    });
};

// Use of Object.values(object).includes(string) was recommended by AI, but decomposition into a template function was not.
function parseEnum<T>(enumObject: object, value: string | null): T | null {
    if (value === null) return null;
    return Object.values(enumObject).includes(value as T) ? (value as T) : null;
}
