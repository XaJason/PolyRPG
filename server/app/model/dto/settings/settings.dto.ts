import { Settings } from '@common/interface/settings.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class SettingsDto implements Settings {
    @ApiProperty({ readOnly: true })
    @Expose()
    mapSize: {
        [key: string]: {
            name: string;
            size: number;
            maxStartPoints: number;
            maxSanctuaries: number;
        };
    };

    @ApiProperty({ readOnly: true })
    @Expose()
    maxPreviewImageSizeBytes: number;
}
