import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, RedirectCommand, ResolveFn, Router } from '@angular/router';
import { EditorService } from '@app/services/editor/editor.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMap } from '@common/interface/game-map.interface';
import { catchError, of } from 'rxjs';

// Parameters
const ID_PARAM = 'id';
const GAME_TYPE_PARAM = 'gameType';
const MAP_SIZE_PARAM = 'mapSize';

export const editorPageResolver: ResolveFn<GameMap | RedirectCommand> = (route: ActivatedRouteSnapshot) => {
    const editorService = inject(EditorService);
    const router = inject(Router);

    const redirectToAdmin = () => new RedirectCommand(router.parseUrl('/admin'));

    const mapId = route.queryParamMap.get(ID_PARAM) ?? '';
    const gameType: GameType | null = parseEnum(GameType, route.queryParamMap.get(GAME_TYPE_PARAM));
    const mapSize: MapSize | null = parseEnum(MapSize, route.queryParamMap.get(MAP_SIZE_PARAM));

    if (mapId !== '') {
        // Use of 'of' was recommended by AI to simplify the propagation of the observable.
        return editorService.fetchExistingGameMap(mapId).pipe(catchError(() => of(redirectToAdmin())));
    } else if (gameType !== null && mapSize !== null) {
        editorService.setCreatingNewLevel(true);

        return editorService.fetchTemplateGameMap(gameType, mapSize).pipe(catchError(() => of(redirectToAdmin())));
    }

    return redirectToAdmin();
};

// Use of Object.values(object).includes(string) was recommended by AI, but decomposition into a template function was not.
function parseEnum<T>(enumObject: object, value: string | null): T | null {
    if (value === null) return null;
    return Object.values(enumObject).includes(value as T) ? (value as T) : null;
}
