import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { GameMap } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsBoolean, IsEmpty, IsEnum, IsMongoId, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
    @IsNotEmpty({ message: "The game map ID must not be empty." })
    @IsMongoId({ message: "The game map ID must be a valid ID." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'The game map visibility must not be empty.' })
    @IsBoolean({ message: 'The game map visibility must be a boolean.' })
    @Expose()
    isVisible: boolean;

    /* Backend managed field */
    @IsOptional()
    @IsEmpty({ message: 'The lastModified field must not be provided.' })
    @Expose()
    lastModified?: Date;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString({ message: "The preview URL must be a string." })
    @Expose()
    previewUrl?: string;

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString({ message: 'The preview version must be a string.' })
    @Expose()
    previewVersion?: string;

    @ApiProperty({ required: false, enum: PreviewFormat })
    @IsOptional()
    @IsEnum(PreviewFormat, { message: `The preview format must be a value of ${Object.values(PreviewFormat).join(', ')}.` })
    @Expose()
    previewFormat?: PreviewFormat;

    @ApiProperty({ required: false })
    @IsOptional()
    @Expose()
    previewUpdatedAt?: Date;
}
