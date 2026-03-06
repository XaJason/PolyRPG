import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, RedirectCommand, ResolveFn, Router } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { EditorService } from '@app/services/editor/editor.service';
import { GameMapService } from '@app/services/game-map/game-map.service';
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
    const gameMapService = inject(GameMapService);
    const router = inject(Router);

    const redirectToAdmin = () => new RedirectCommand(router.createUrlTree(['/', RoutePath.Admin]));

    const mapId: string | null = route.queryParamMap.get(ID_PARAM);
    const gameType: GameType | null = parseEnum(GameType, route.queryParamMap.get(GAME_TYPE_PARAM));
    const mapSize: MapSize | null = parseEnum(MapSize, route.queryParamMap.get(MAP_SIZE_PARAM));

    if (mapId !== null) {
        editorService.setCreatingNewMap(false);
        // Use of 'of' was recommended by AI to simplify the propagation of the observable.
        return gameMapService.getGameMap(mapId).pipe(catchError(() => of(redirectToAdmin())));
        // For sprint 1, the CTF mode is not yet implemented
    } else if (gameType !== null && mapSize !== null && gameType !== GameType.Ctf) {
        editorService.setCreatingNewMap(true);

        return gameMapService.getTemplateGameMap(gameType, mapSize).pipe(catchError(() => of(redirectToAdmin())));
    }

    return redirectToAdmin();
};

// Use of Object.values(object).includes(string) was recommended by AI, but decomposition into a template function was not.
function parseEnum<T>(enumObject: object, value: string | null): T | null {
    if (value === null) return null;
    return Object.values(enumObject).includes(value as T) ? (value as T) : null;
}
