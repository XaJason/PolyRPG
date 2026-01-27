import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, ResolveFn } from '@angular/router';
import { EditorPageData } from '@app/interfaces/editor/editor-page-data.interface';
import { EditorService } from '@app/services/editor/editor.service';
import { forkJoin } from 'rxjs';

export const editorPageResolver: ResolveFn<EditorPageData> = (route: ActivatedRouteSnapshot) => {
    const editorService = inject(EditorService);
    const mapId = route.paramMap.get('id') ?? '';

    // Use for forkJoin was recommended by AI as a way to have a single resolver instead of two
    return forkJoin({
        gameMap: editorService.fetchGameMap(mapId),
        settings: editorService.fetchSettings(),
    });
};
