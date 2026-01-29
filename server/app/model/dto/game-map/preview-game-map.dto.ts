import { ApiProperty } from '@nestjs/swagger';
import { IsByteLength, IsNotEmpty, IsString } from 'class-validator';
import { GameMapPreviewResponse, GameMapPreviewCall } from '@common/interface/game-map.interface';
import { IsBase64Image } from '@app/model/validator/is-base64-image.validator';

export const MAX_PREVIEW_IMAGE_SIZE_BYTES = 500000; // 500 KB

export class GameMapPreviewCallDto implements GameMapPreviewCall {
    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    @IsBase64Image()
    @IsByteLength(0, MAX_PREVIEW_IMAGE_SIZE_BYTES, {
        message: `Preview image must not exceed ${MAX_PREVIEW_IMAGE_SIZE_BYTES} bytes`,
    })
    previewImage: string;
}

export class GameMapPreviewResponseDto extends GameMapPreviewCallDto implements GameMapPreviewResponse {
    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    id: string;
}
