import { ApiProperty } from '@nestjs/swagger';
import { IsByteLength, IsMongoId, IsNotEmpty, IsString } from 'class-validator';
import { GameMapPreviewResponse, GameMapPreviewCall } from '@common/interface/game-map.interface';
import { IsBase64Image } from '@app/model/validator/is-base64-image.validator';
import { Expose } from 'class-transformer';
import { MAX_PREVIEW_IMAGE_SIZE_BYTES } from '@common/constants';

export class GameMapPreviewCallDto implements GameMapPreviewCall {
    @ApiProperty()
    @IsNotEmpty({ message: "L'image de prévisualisation ne doit pas être vide." })
    @IsString({ message: "L'image de prévisualisation doit être une chaîne de caractères." })
    @IsBase64Image({ message: "L'image de prévisualisation doit être une image encodée en base64 valide." })
    @IsByteLength(0, MAX_PREVIEW_IMAGE_SIZE_BYTES, {
        message: `L'image de prévisualisation ne doit pas dépasser ${MAX_PREVIEW_IMAGE_SIZE_BYTES} octets.`,
    })
    @Expose()
    public previewImage: string;
}

export class GameMapPreviewResponseDto extends GameMapPreviewCallDto implements GameMapPreviewResponse {
    @ApiProperty()
    @IsNotEmpty({ message: "L'identifiant de la carte de jeu ne doit pas être vide." })
    @IsMongoId({ message: "L'identifiant de la carte de jeu doit être un identifiant valide." })
    @Expose()
    public id: string;
}
