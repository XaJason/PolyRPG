import { InjectionToken } from '@angular/core';

/**
 * Injection token for the current game ID.
 * Provides the string ID of the game that the client is connected to.
 */
export const GAME_ID = new InjectionToken<string>('game-id');
