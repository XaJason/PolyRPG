import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { ObjectTool } from './object-tools';

export class HealthSanctuaryTool extends ObjectTool {
    protected getObjectCoordinates(map: GameMap): Coordinate[] {
        if (map.healthSanctuaries) return map.healthSanctuaries;
        else return this.undefinedCoordinates;
    }

    protected setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap {
        map.healthSanctuaries = objects;
        return map;
    }
}

export class CombatSanctuaryTool extends ObjectTool {
    protected getObjectCoordinates(map: GameMap): Coordinate[] {
        if (map.combatSanctuaries) return map.combatSanctuaries;
        else return this.undefinedCoordinates;
    }

    protected setObjectCoordinates(map: GameMap, objects: Coordinate[]): GameMap {
        map.combatSanctuaries = objects;
        return map;
    }
}
