import { NoContentInterceptor } from '@app/interceptors/no-content.interceptor';
import { CreateGameMapDto, CreateGameMapResponseDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapVisibilityDto } from '@app/model/dto/game-map/game-map-visibility.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewCallDto, GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { GAME_MAP_NOT_FOUND_MESSAGE } from '@app/services/game-map/game-map-errors.constants';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiInternalServerErrorResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiQuery,
    ApiTags,
} from '@nestjs/swagger';

@ApiTags('Game Map')
@Controller('game-map')
export class GameMapController {
    public constructor(private readonly gameMapService: GameMapService) {}

    @ApiOkResponse({
        description: 'Get all game maps or filter by criteria',
        type: GameMapInfoDto,
        isArray: true,
    })
    @ApiNoContentResponse({
        description: 'Return NO_CONTENT http status if no game maps are found',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @ApiQuery({ name: 'gameType', required: false, type: String })
    @ApiQuery({ name: 'mapSize', required: false, type: String })
    @ApiQuery({ name: 'isVisible', required: false, type: Boolean })
    @UseInterceptors(NoContentInterceptor)
    @HttpCode(HttpStatus.OK)
    @Get('/')
    public async getAllGameMaps(
        @Query('gameType') gameType: string,
        @Query('mapSize') mapSize: string,
        @Query('isVisible') isVisible: boolean | undefined,
    ): Promise<GameMapInfoDto[]> {
        const filters: GameMapFilters = {};
        if (gameType) filters.gameType = gameType;
        if (mapSize) filters.mapSize = mapSize;
        if (typeof isVisible === 'boolean') filters.isVisible = isVisible;

        return Object.keys(filters).length ? await this.gameMapService.getGameMapsByFilter(filters) : await this.gameMapService.getAllGameMaps();
    }

    @ApiOkResponse({
        description: 'Get template map for a given map size',
        type: GameMapTemplateDto,
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if map size is invalid',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @ApiQuery({ name: 'mapSize', required: true, type: String })
    @ApiQuery({ name: 'gameType', required: true, type: String })
    @HttpCode(HttpStatus.OK)
    @Get('/template')
    public async getTemplateGameMap(@Query('mapSize') mapSize: MapSize, @Query('gameType') gameType: GameType): Promise<GameMapTemplateDto> {
        return this.gameMapService.getTemplateGameMap(mapSize, gameType);
    }

    @ApiOkResponse({
        description: 'Get a specific game map by id',
        type: GameMapDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NotFound http status if game map with given id does not exist',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.OK)
    @Get('/:id')
    public async getGameMap(@Param('id') id: string): Promise<GameMapDto> {
        const gameMap = await this.gameMapService.getGameMap(id);

        if (gameMap === null) return Promise.reject({ type: ErrorType.NotFound, message: GAME_MAP_NOT_FOUND_MESSAGE } as ErrorSchema);

        return gameMap;
    }

    @ApiCreatedResponse({
        description: 'Create a new game map',
        type: CreateGameMapResponseDto,
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if creation data is invalid',
    })
    @ApiConflictResponse({
        description: 'Return Conflict http status if a game map with the same name already exists',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.CREATED)
    @Post('/')
    public async createGameMap(@Body() createGameMapDto: CreateGameMapDto): Promise<CreateGameMapResponseDto> {
        const newGameMapId: string = await this.gameMapService.addGameMap(createGameMapDto);
        return { id: newGameMapId };
    }

    @ApiOkResponse({
        description: 'Set visibility of a game map by id',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if id or new visibility data is invalid',
    })
    @ApiNotFoundResponse({
        description: 'Return NotFound http status if game map with given id does not exist',
    })
    @ApiConflictResponse({
        description: 'Return Conflict http status if new game map name already exists',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.OK)
    @Patch('/:id/visibility')
    public async setGameMapVisibility(@Param('id') id: string, @Body() body: GameMapVisibilityDto): Promise<void> {
        await this.gameMapService.setGameMapVisibility(id, body.isVisible);
    }

    @ApiNoContentResponse({
        description: 'Delete a game map by id',
    })
    @ApiNotFoundResponse({
        description: 'Return NotFound http status if game map with given id does not exist',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.NO_CONTENT)
    @Delete('/:id')
    public async deleteGameMap(@Param('id') id: string): Promise<void> {
        await this.gameMapService.deleteGameMap(id);
    }

    @ApiOkResponse({
        description: 'Modify an existing game map',
    })
    @ApiNotFoundResponse({
        description: 'Return NotFound http status if game map with given id does not exist',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if update data is invalid',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.OK)
    @Put('/:id')
    public async modifyGameMap(@Param('id') id: string, @Body() updateGameMapDto: UpdateGameMapDto): Promise<void> {
        updateGameMapDto.id = id;
        updateGameMapDto.isVisible = false;
        await this.gameMapService.modifyGameMap(updateGameMapDto);
    }

    @ApiCreatedResponse({
        description: 'Set preview image for a game map',
    })
    @ApiNotFoundResponse({
        description: 'Return NotFound http status if game map with given id does not exist',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if preview image data is invalid',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.CREATED)
    @Put('/:id/preview')
    public async setGameMapPreviewImage(@Param('id') id: string, @Body() body: GameMapPreviewCallDto): Promise<void> {
        await this.gameMapService.setGameMapPreviewImage({ id, previewImage: body.previewImage });
    }

    @ApiOkResponse({
        description: 'Get preview image for a game map',
        type: GameMapPreviewResponseDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NotFound http status if game map with given id does not exist or has no preview image',
    })
    @ApiNoContentResponse({
        description: 'Return NO_CONTENT http status if game map has no preview image',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @UseInterceptors(NoContentInterceptor)
    @HttpCode(HttpStatus.OK)
    @Get('/:id/preview')
    public async getGameMapPreviewImage(@Param('id') id: string): Promise<GameMapPreviewResponseDto> {
        return this.gameMapService.getGameMapPreviewImage(id);
    }
}
