import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { GameMap } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsBoolean, IsEmpty, IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
    @IsNotEmpty({ message: "L'identifiant de la carte de jeu ne doit pas être vide." })
    @IsMongoId({ message: "L'identifiant de la carte de jeu doit être un identifiant valide." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La visibilité de la carte de jeu ne doit pas être vide.' })
    @IsBoolean({ message: 'La visibilité de la carte de jeu doit être un booléen.' })
    @Expose()
    isVisible: boolean;

    /* Backend managed field */
    @IsOptional()
    @IsEmpty({ message: 'Le champ lastModified ne doit pas être fourni.' })
    @Expose()
    lastModified?: Date;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString({ message: "L'URL de prévisualisation doit être une chaîne de caractères." })
    @Expose()
    previewUrl?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString({ message: 'La version de prévisualisation doit être une chaîne de caractères.' })
    @Expose()
    previewVersion?: string;

    @ApiProperty({ required: false, enum: PreviewFormat })
    @IsOptional()
    @IsEnum(PreviewFormat, { message: `Le format de prévisualisation doit être une valeur de ${Object.values(PreviewFormat).join(', ')}.` })
    @Expose()
    previewFormat?: PreviewFormat;

    @ApiProperty({ required: false })
    @IsOptional()
    @Expose()
    previewUpdatedAt?: Date;
}
