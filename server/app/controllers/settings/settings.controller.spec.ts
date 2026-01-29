import { Test, TestingModule } from '@nestjs/testing';
import { SettingsController } from './settings.controller';
import { Response } from 'express';
import { HttpStatus } from '@nestjs/common';
import { SettingsService } from '@app/services/settings/settings.service';
import { createStubInstance, SinonStubbedInstance } from 'sinon';
import { SettingsDto } from '@app/model/dto/settings/settings.dto';

describe('SettingsController', () => {
    let controller: SettingsController;
    let settingsService: SinonStubbedInstance<SettingsService>;
    let fakeSettings: SettingsDto;

    beforeEach(async () => {
        settingsService = createStubInstance(SettingsService);
        fakeSettings = {
            mapSize: { size: { name: 'Small', size: 100, maxStartPoints: 4, maxSanctuaries: 2 } },
            defaultTileType: 0,
            maxPreviewImageSizeBytes: 1048576,
        };
        const module: TestingModule = await Test.createTestingModule({
            controllers: [SettingsController],
            providers: [
                {
                    provide: SettingsService,
                    useValue: settingsService,
                },
            ],
        }).compile();

        controller = module.get<SettingsController>(SettingsController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('getSettings should return settings', async () => {
        const res = {} as Response;

        settingsService.getSettings.returns(fakeSettings);

        res.status = (code: number) => {
            expect(code).toEqual(HttpStatus.OK);
            return res;
        };

        res.json = (body: SettingsDto) => {
            expect(body).toBeDefined();
            expect(body).toMatchObject(fakeSettings);
            return res;
        };

        await controller.getSettings(res);
    });

    it('getSettings should handle errors', async () => {
        const res = {} as Response;
        res.status = (code: number) => {
            expect(code).toEqual(HttpStatus.INTERNAL_SERVER_ERROR);
            return res;
        };

        res.json = () => {
            return res;
        };

        settingsService.getSettings.throws(new Error('Unexpected error'));

        await controller.getSettings(res);
    });
});
