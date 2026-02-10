import { MapSize } from "@common/enum/map-size.enum";

export interface MapSizeSetting {
    name: string;
    size: number;
    minPlayers: number;
    maxPlayers: number;
    maxStartPoints: number;
    maxSanctuaries: number;
}

export type MapSizesInfos = {
    [key in MapSize]: MapSizeSetting;
};
