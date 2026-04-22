import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localeEn from '@angular/common/locales/en';
import { APP_INITIALIZER, LOCALE_ID, enableProdMode, enableProfiling, provideZoneChangeDetection } from '@angular/core';
import { MAT_ICON_DEFAULT_OPTIONS } from '@angular/material/icon';
import { bootstrapApplication } from '@angular/platform-browser';
import { Routes, provideRouter, withHashLocation } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { DisconnectionHandlerService } from '@app/services/disconnection-handler/disconnection-handler.service';

import { AppComponent } from '@app/pages/app/app.component';

import { editorPageResolver } from '@app/resolvers/editor-page.resolver';
import { environment } from '@env/environment';

if (environment.production) {
    enableProdMode();
}

const buildPageTitle = (routePath: string) => `PolyRPG: ${routePath}`;

const routes: Routes = [
    { path: '', redirectTo: `/${RoutePath.Home}`, pathMatch: 'full' },
    {
        path: RoutePath.Home,
        loadComponent: () => import('@app/pages/main-page/main-page.component').then((m) => m.MainPageComponent),
        title: buildPageTitle('Home'),
    },
    {
        path: RoutePath.Edit,
        loadComponent: () => import('@app/pages/editor-page/editor-page.component').then((m) => m.EditorPageComponent),
        resolve: { editorData: editorPageResolver },
        title: buildPageTitle('Editor'),
    },
    {
        path: RoutePath.Admin,
        loadComponent: () => import('@app/pages/admin-page/admin-page.component').then((m) => m.AdminPageComponent),
        title: buildPageTitle('Map Management'),
    },
    {
        path: RoutePath.Player,
        loadComponent: () => import('@app/pages/player-creation-page/player-creation-page.component').then((m) => m.PlayerCreationPageComponent),
        title: buildPageTitle('Create Player'),
    },
    {
        path: RoutePath.NewGame,
        loadComponent: () => import('@app/pages/new-game-page/new-game-page.component').then((m) => m.NewGamePageComponent),
        title: buildPageTitle('Create Game'),
    },
    {
        path: RoutePath.Lobby,
        loadComponent: () => import('@app/pages/lobby-page/lobby-page.component').then((m) => m.LobbyPageComponent),
        title: buildPageTitle('Lobby'),
    },
    {
        path: RoutePath.Game,
        loadComponent: () => import('@app/pages/game-page/game-page.component').then((m) => m.GamePageComponent),
        title: buildPageTitle('Game'),
    },
    {
        path: RoutePath.FinalStats,
        loadComponent: () => import('@app/pages/final-stats-page/final-stats-page.component').then((m) => m.FinalStatsPageComponent),
        title: buildPageTitle('Final Statistics'),
    },
    {
        path: RoutePath.JoinGame,
        loadComponent: () => import('@app/pages/join-page/join-page.component').then((m) => m.JoinPageComponent),
        title: buildPageTitle('Join Game'),
    },
    { path: '**', redirectTo: `/${RoutePath.Home}` },
];

registerLocaleData(localeEn);

enableProfiling();
bootstrapApplication(AppComponent, {
    providers: [
        provideZoneChangeDetection(),
        provideHttpClient(),
        provideRouter(routes, withHashLocation()),
        {
            provide: APP_INITIALIZER,
            multi: true,
            useFactory: () => () => undefined,
            deps: [DisconnectionHandlerService],
        },
        { provide: MAT_ICON_DEFAULT_OPTIONS, useValue: { fontSet: 'material-symbols-rounded' } },
        { provide: LOCALE_ID, useValue: 'en-US' },
    ],
});
