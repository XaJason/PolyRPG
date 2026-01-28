import { Test } from '@nestjs/testing';
import { SettingsService } from './settings.service';
import settingsObject from '@assets/settings.json';

describe('SettingsService', () => {
    let service: SettingsService;

    beforeAll(async () => {
        const module = await Test.createTestingModule({
            providers: [SettingsService],
        }).compile();

        service = module.get<SettingsService>(SettingsService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    it('getSettings should return settings', () => {
        const settings = service.getSettings();

        expect(settings).toMatchObject(settingsObject);
    });
});
