import { Settings } from '@common/interface/settings.interface';
import { Injectable } from '@nestjs/common';
import settingsJson from '@assets/settings.json';
import { SettingsDto } from '@app/model/dto/settings/settings.dto';

@Injectable()
export class SettingsService {
    private settings: Settings;

    constructor() {
        this.settings = settingsJson as Settings;
    }

    getSettings(): SettingsDto {
        return this.settings as SettingsDto;
    }
}
