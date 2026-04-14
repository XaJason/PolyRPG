import { ObjectTileInfo } from '@app/interfaces/game/object-tile-info.interface';
import { TerrainTileInfo } from '@app/interfaces/game/terrain-tile-info.interface';
import { NotificationData } from '@app/interfaces/notification.interface';
import { TILE_MOVEMENT_COST } from '@common/common.constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

export const AVATAR_ICON_SIZE = 96;
export const DEBUG_MODE_TOGGLE_KEY = 'm';
export const GAME_OVER_REDIRECT_DELAY_MS = 5000;
export const PRE_TURN_DELAY_SECONDS = 3;
export const PRE_TURN_NOTIFICATION_DURATION_MS = 3000;

export const PLAYER_TURN_WAITING_TEXT = 'En attente de joueurs...';
export const PLAYER_TURN_PRE_TURN_NOTIFICATION = (playerName: string, countdown: number): NotificationData => ({
    title: 'PROCHAIN TOUR',
    description: PLAYER_TURN_PRE_TURN_TEXT(playerName, countdown),
    level: 'info',
    dismissable: true,
    durationMs: PRE_TURN_NOTIFICATION_DURATION_MS,
});

export const buildActionResultMessage = (message: string): NotificationData => ({
    title: "RÉSULTAT D'ACTION",
    description: message,
    level: 'info',
    dismissable: true,
});

export const PLAYER_TURN_PRE_TURN_TEXT = (playerName: string, countdown: number) =>
    `Le tour de ${playerName} commence dans ${countdown} seconde${countdown === 1 ? '' : 's'}.`;
export const PLAYER_TURN_ACTIVE_TEXT = (playerName: string) => `C'est au tour de ${playerName}!`;
export const PLAYER_TURN_SELF_TEXT = "C'est à ton tour!";

export const TERRAIN_TILES_INFO: Record<MapTerrainType, TerrainTileInfo> = {
    [MapTerrainType.Ground]: {
        textureUrl: 'assets/tiles/grass.png',
        name: 'Gazon',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ground],
        effect: 'Aucun effet.',
    },
    [MapTerrainType.Ice]: {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Glace',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ice],
        effect: 'Mouvement facile.',
    },
    [MapTerrainType.Water]: {
        textureUrl: 'assets/tiles/water.png',
        name: 'Eau',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Water],
        effect: 'Mouvement difficile.',
    },
    [MapTerrainType.Wall]: {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Mur',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Wall],
        effect: 'Infranchissable.',
    },
    [MapTerrainType.ClosedDoor]: {
        textureUrl: 'assets/tiles/closed_door.png',
        name: 'Porte fermée',
        cost: TILE_MOVEMENT_COST[MapTerrainType.ClosedDoor],
        effect: 'Peut être ouverte.',
    },
    [MapTerrainType.OpenDoor]: {
        textureUrl: 'assets/tiles/open_door.png',
        name: 'Porte ouverte',
        cost: TILE_MOVEMENT_COST[MapTerrainType.OpenDoor],
        effect: 'Peut être fermée.',
    },
};

export const OBJECT_TILES_INFO: Record<MapObjectType, ObjectTileInfo> = {
    [MapObjectType.StartPoint]: {
        textureUrl: 'assets/tiles/start.png',
        name: 'Point de départ',
        effect: 'Point de départ du joueur. Point de réapparition. Objectif CTF.',
        tileSize: 1,
    },
    [MapObjectType.HealthSanctuary]: {
        textureUrl: 'assets/tiles/health_sanctuary.png',
        name: 'Sanctuaire de soin',
        effect: 'Sanctuaire permettant de régénérer la vie du joueur.',
        tileSize: 2,
        tiledTextureUrls: [
            ['assets/tiles/health_sanctuary_tl.png', 'assets/tiles/health_sanctuary_tr.png'],
            ['assets/tiles/health_sanctuary_bl.png', 'assets/tiles/health_sanctuary_br.png'],
        ],
    },
    [MapObjectType.CombatSanctuary]: {
        textureUrl: 'assets/tiles/combat_sanctuary.png',
        name: 'Sanctuaire de combat',
        effect: "Sanctuaire donnant un bonus de +1 d'attaque et +1 de défense jusqu'à la fin du prochain tour du joueur.",
        tileSize: 2,
        tiledTextureUrls: [
            ['assets/tiles/combat_sanctuary_tl.png', 'assets/tiles/combat_sanctuary_tr.png'],
            ['assets/tiles/combat_sanctuary_bl.png', 'assets/tiles/combat_sanctuary_br.png'],
        ],
    },
    [MapObjectType.Flag]: {
        textureUrl: 'assets/tiles/flag.png',
        name: 'Drapeau',
        effect: 'Drapeau à capturer. Objectif CTF.',
        tileSize: 1,
    },
};
