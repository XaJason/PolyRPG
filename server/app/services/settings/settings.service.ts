import { SettingsDto } from '@app/model/dto/settings/settings.dto';
import settingsJson from '@assets/settings.json';
import { MapSize } from '@common/enum/map-size.enum';
import { Settings } from '@common/interface/settings.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class SettingsService {
    private settings: Settings;

    constructor() {
        this.settings = settingsJson as Settings;
    }

    getSettings(): SettingsDto {
        return this.settings as SettingsDto;
    }

    getMaxStartPoints(mapSize: MapSize): number {
        return this.settings.mapSize[mapSize].maxStartPoints;
    }
}
