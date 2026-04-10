import { ObjectTileInfo } from '@app/interfaces/game/object-tile-info.interface';
import { TerrainTileInfo } from '@app/interfaces/game/terrain-tile-info.interface';
import { NotificationData } from '@app/interfaces/notification.interface';
import { TILE_MOVEMENT_COST } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

export const AVATAR_ICON_SIZE = 96;
export const DEBUG_MODE_TOGGLE_KEY = 'm';
export const GAME_OVER_REDIRECT_DELAY_MS = 2000;
export const PRE_TURN_DELAY_SECONDS = 3;
export const PRE_TURN_NOTIFICATION_DURATION_MS = 3000;

export const ATTACK_DIRECTIONS: readonly Direction[] = [Direction.Up, Direction.Right, Direction.Down, Direction.Left];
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

export const PLAYER_TURN_PRE_TURN_TEXT = (playerName: string, countdown: number) => `Le tour de ${playerName} commence dans ${countdown} secondes.`;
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
    },
    [MapObjectType.HealthSanctuary]: {
        textureUrl: 'assets/tiles/health_sanctuary.png',
        name: 'Sanctuaire de soin',
        effect: 'Sanctuaire permettant de régénérer la vie du joueur.',
        tiledTextureUrls: [
            ['assets/tiles/health_sanctuary_tl.png', 'assets/tiles/health_sanctuary_tr.png'],
            ['assets/tiles/health_sanctuary_bl.png', 'assets/tiles/health_sanctuary_br.png'],
        ],
    },
    [MapObjectType.CombatSanctuary]: {
        textureUrl: 'assets/tiles/combat_sanctuary.png',
        name: 'Sanctuaire de combat',
        effect: "Sanctuaire permettant de régénérer les points d'action du joueur.",
        tiledTextureUrls: [
            ['assets/tiles/combat_sanctuary_tl.png', 'assets/tiles/combat_sanctuary_tr.png'],
            ['assets/tiles/combat_sanctuary_bl.png', 'assets/tiles/combat_sanctuary_br.png'],
        ],
    },
    [MapObjectType.Flag]: {
        textureUrl: 'assets/tiles/flag.png',
        name: 'Drapeau',
        effect: 'Drapeau à capturer. Objectif CTF.',
    },
};
