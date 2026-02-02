import { provideHttpClient } from '@angular/common/http';
import { enableProdMode, enableProfiling, provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { Routes, provideRouter, withHashLocation } from '@angular/router';
import { RoutePath } from '@app/enum/routes.enum';
import { AdminPageComponent } from '@app/pages/admin-page/admin-page.component';
import { AppComponent } from '@app/pages/app/app.component';
import { MainPageComponent } from '@app/pages/main-page/main-page.component';
import { environment } from './environments/environment';
import { PlayerCreationComponent } from '@app/pages/player-creation-page/player-creation-page.component';
import { GameCreationComponent } from '@app/pages/new-game-page/new-game-page.component';
import { GameLobbyComponent } from '@app/pages/lobby-page/lobby-page.component';

if (environment.production) {
    enableProdMode();
}

const routes: Routes = [
    { path: '', redirectTo: `/${RoutePath.HOME}`, pathMatch: 'full' },
    { path: RoutePath.HOME, component: MainPageComponent },
    { path: RoutePath.ADMIN, component: AdminPageComponent },
    { path: RoutePath.PLAYER, component: PlayerCreationComponent },
    { path: RoutePath.NEW_GAME, component: GameCreationComponent },
    { path: RoutePath.LOBBY, component: GameLobbyComponent },
    { path: '**', redirectTo: `/${RoutePath.HOME}` },
];

enableProfiling();
bootstrapApplication(AppComponent, {
    providers: [provideZoneChangeDetection(), provideHttpClient(), provideRouter(routes, withHashLocation())],
});
