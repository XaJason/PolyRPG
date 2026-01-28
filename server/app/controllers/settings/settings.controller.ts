import { SettingsDto } from '@app/model/dto/settings/settings.dto';
import { SettingsService } from '@app/services/settings/settings-service';
import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiInternalServerErrorResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';

@ApiTags('Settings')
@Controller('settings')
export class SettingsController {
    constructor(private readonly settingsService: SettingsService) {}

    @ApiOkResponse({
        description: 'Returns the current settings',
        type: SettingsDto,
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Get()
    async getSettings(@Res() response: Response) {
        try {
            const settings = this.settingsService.getSettings();
            response.set('Cache-Control', 'max-age=3600');
            response.status(HttpStatus.OK).json(settings);
        } catch (error) {
            response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ message: 'An unexpected error occurred', error });
        }
    }
}
