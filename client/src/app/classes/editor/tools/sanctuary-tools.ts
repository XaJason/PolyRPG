import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { ObjectTool } from './object-tools';

export class HealthSanctuaryTool extends ObjectTool {
    protected getObjectCoordinates(map: GameMap): Coordinate[] {
        return map.healthSanctuaries;
    }

    protected setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap {
        map.healthSanctuaries = objects;
        return map;
    }
}

export class CombatSanctuaryTool extends ObjectTool {
    protected getObjectCoordinates(map: GameMap): Coordinate[] {
        return map.combatSanctuaries;
    }

    protected setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap {
        map.combatSanctuaries = objects;
        return map;
    }
}
