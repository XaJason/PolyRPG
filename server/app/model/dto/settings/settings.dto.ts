import { TileType } from '@common/enum/tile-type.enum';
import { MapSizeSetting, Settings } from '@common/interface/settings.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class SettingsDto implements Settings {
    @ApiProperty({ readOnly: true })
    @Expose()
    mapSize: {
        [key: string]: MapSizeSetting;
    };

    @ApiProperty({ readOnly: true })
    @Expose()
    defaultTileType: TileType;

    @ApiProperty({ readOnly: true })
    @Expose()
    preview: { size: number; type: string; quality: number };

    @ApiProperty({ readOnly: true })
    @Expose()
    maxPreviewImageSizeBytes: number;
}
