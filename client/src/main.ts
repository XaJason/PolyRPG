import { provideHttpClient } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID, enableProdMode, enableProfiling, provideZoneChangeDetection } from '@angular/core';
import { MAT_ICON_DEFAULT_OPTIONS } from '@angular/material/icon';
import { bootstrapApplication } from '@angular/platform-browser';
import { Routes, provideRouter, withHashLocation } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { AdminPageComponent } from '@app/pages/admin-page/admin-page.component';
import { AppComponent } from '@app/pages/app/app.component';
import { EditorPageComponent } from '@app/pages/editor-page/editor-page.component';
import { GameLobbyComponent } from '@app/pages/lobby-page/lobby-page.component';
import { MainPageComponent } from '@app/pages/main-page/main-page.component';
import { GameCreationComponent } from '@app/pages/new-game-page/new-game-page.component';
import { PlayerCreationComponent } from '@app/pages/player-creation-page/player-creation-page.component';
import { editorPageResolver } from '@app/resolvers/editor-page.resolver';
import { environment } from '@env/environment';

if (environment.production) {
    enableProdMode();
}

const routes: Routes = [
    { path: '', redirectTo: `/${RoutePath.Home}`, pathMatch: 'full' },
    { path: RoutePath.Home, component: MainPageComponent },
    { path: RoutePath.Edit, component: EditorPageComponent, resolve: { editorData: editorPageResolver } },
    { path: RoutePath.Admin, component: AdminPageComponent },
    { path: RoutePath.Player, component: PlayerCreationComponent },
    { path: RoutePath.NewGame, component: GameCreationComponent },
    { path: RoutePath.Lobby, component: GameLobbyComponent },
    { path: '**', redirectTo: `/${RoutePath.Home}` },
];

// AI Declaration: Local setting was recommended by AI as a measure to enforce date formatting in french
registerLocaleData(localeFr);

enableProfiling();
bootstrapApplication(AppComponent, {
    providers: [
        provideZoneChangeDetection(),
        provideHttpClient(),
        provideRouter(routes, withHashLocation()),
        { provide: MAT_ICON_DEFAULT_OPTIONS, useValue: { fontSet: 'material-symbols-rounded' } },
        { provide: LOCALE_ID, useValue: 'fr' },
    ],
});
