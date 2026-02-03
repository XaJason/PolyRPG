import { provideHttpClient } from '@angular/common/http';
import { enableProdMode, enableProfiling, provideZoneChangeDetection } from '@angular/core';
import { MAT_ICON_DEFAULT_OPTIONS } from '@angular/material/icon';
import { bootstrapApplication } from '@angular/platform-browser';
import { Routes, provideRouter, withHashLocation } from '@angular/router';
import { AdminPageComponent } from '@app/pages/admin-page/admin-page.component';
import { AppComponent } from '@app/pages/app/app.component';
import { EditorPageComponent } from '@app/pages/editor-page/editor-page.component';
import { GamePageComponent } from '@app/pages/game-page/game-page.component';
import { GameLobbyComponent } from '@app/pages/lobby-page/lobby-page.component';
import { MainPageComponent } from '@app/pages/main-page/main-page.component';
import { GameCreationComponent } from '@app/pages/new-game-page/new-game-page.component';
import { PlayerCreationComponent } from '@app/pages/player-creation-page/player-creation-page.component';
import { editorPageResolver } from '@app/resolvers/editor-page.resolver';
import { environment } from './environments/environment';

if (environment.production) {
    enableProdMode();
}

const routes: Routes = [
    { path: '', redirectTo: '/home', pathMatch: 'full' },
    { path: 'home', component: MainPageComponent },
    { path: 'editor', component: EditorPageComponent, resolve: { editorData: editorPageResolver } },
    { path: 'game', component: GamePageComponent },
    { path: 'admin', component: AdminPageComponent },
    { path: 'player', component: PlayerCreationComponent },
    { path: 'new-game', component: GameCreationComponent },
    { path: 'lobby', component: GameLobbyComponent },
    { path: '**', redirectTo: '/home' },
];

enableProfiling();
bootstrapApplication(AppComponent, {
    providers: [
        provideZoneChangeDetection(),
        provideHttpClient(),
        provideRouter(routes, withHashLocation()),
        { provide: MAT_ICON_DEFAULT_OPTIONS, useValue: { fontSet: 'material-symbols-rounded' } },
    ],
});
