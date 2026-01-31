import { CreateGameMapDto, CreateGameMapResponseDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapVisibilityDto } from '@app/model/dto/game-map/game-map-visibility.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewCallDto, GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { Body, Controller, Delete, Get, HttpStatus, Param, Patch, Post, Put, Query, Res } from '@nestjs/common';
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
import { Response } from 'express';

@ApiTags('Game Map')
@Controller('game-map')
export class GameMapController {
    constructor(private readonly gameMapService: GameMapService) {}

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
    @Get('/')
    async getAllGameMaps(
        @Query('gameType') gameType: string,
        @Query('mapSize') mapSize: string,
        @Query('isVisible') isVisible: boolean,
        @Res() response: Response,
    ) {
        const filters: GameMapFilters = {};
        if (gameType) filters.gameType = gameType;
        if (mapSize) filters.mapSize = mapSize;
        if (isVisible !== undefined) filters.isVisible = isVisible;

        const gameMaps: GameMapInfoDto[] = Object.keys(filters).length
            ? await this.gameMapService.getGameMapsByFilter(filters)
            : await this.gameMapService.getAllGameMaps();

        if (gameMaps.length === 0) {
            return response.status(HttpStatus.NO_CONTENT).json([]);
        }

        response.status(HttpStatus.OK).json(gameMaps);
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
    @Get('/template')
    async getTemplateGameMap(@Query('mapSize') mapSize: MapSize, @Query('gameType') gameType: GameType, @Res() response: Response) {
        const templateMap: GameMapTemplateDto = await this.gameMapService.getTemplateGameMap(mapSize, gameType);
        response.status(HttpStatus.OK).json(templateMap);
    }

    @ApiOkResponse({
        description: 'Get a specific game map by id',
        type: GameMapDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Get('/:id')
    async getGameMap(@Param('id') id: string, @Res() response: Response) {
        const gameMap: GameMapDto = await this.gameMapService.getGameMap(id);
        if (!gameMap) {
            return response.status(HttpStatus.NOT_FOUND);
        }
        response.status(HttpStatus.OK).json(gameMap);
    }

    @ApiCreatedResponse({
        description: 'Create a new game map',
        type: CreateGameMapResponseDto,
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if creation data is invalid',
    })
    @ApiConflictResponse({
        description: 'Return CONFLICT http status if a game map with the same name already exists',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Post('/')
    async createGameMap(@Body() createGameMapDto: CreateGameMapDto, @Res() response: Response) {
        const newGameMapId: string = await this.gameMapService.addGameMap(createGameMapDto);
        response.status(HttpStatus.CREATED).json({ id: newGameMapId });
    }

    @ApiOkResponse({
        description: 'Set delete a game map by id',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if id or new visibility data is invalid',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @ApiConflictResponse({
        description: 'Return CONFLICT http status if new game map name already exists',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Patch('/:id/visibility')
    async setGameMapVisibility(@Param('id') id: string, @Body() body: GameMapVisibilityDto, @Res() response: Response) {
        await this.gameMapService.setGameMapVisibility(id, body.isVisible);
        response.status(HttpStatus.OK).send();
    }

    @ApiOkResponse({
        description: 'Set delete a game map by id',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if id or new visibility data is invalid',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Patch('/:id/visibility')
    async setGameMapVisibility(@Param('id') id: string, @Body() body: GameMapVisibilityDto, @Res() response: Response) {
        try {
            await this.gameMapService.setGameMapVisibility(id, body.isVisible);
            response.status(HttpStatus.OK).send();
        } catch (error) {
            const message = getErrorMessage(error);
            response.status(getErrorResponseCode(message)).json({ message });
        }
    }

    @ApiNoContentResponse({
        description: 'Delete a game map by id',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Delete('/:id')
    async deleteGameMap(@Param('id') id: string, @Res() response: Response) {
        await this.gameMapService.deleteGameMap(id);
        response.status(HttpStatus.NO_CONTENT);
    }

    @ApiOkResponse({
        description: 'Modify an existing game map',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if update data is invalid',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Put('/:id')
    async modifyGameMap(@Param('id') id: string, @Body() updateGameMapDto: UpdateGameMapDto, @Res() response: Response) {
        updateGameMapDto.id = id;
        updateGameMapDto.isVisible = false;
        await this.gameMapService.modifyGameMap(updateGameMapDto);
        response.status(HttpStatus.OK);
    }

    @ApiCreatedResponse({
        description: 'Set preview image for a game map',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if preview image data is invalid',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Put('/:id/preview')
    async setGameMapPreviewImage(@Param('id') id: string, @Body() body: GameMapPreviewCallDto, @Res() response: Response) {
        await this.gameMapService.setGameMapPreviewImage({ id, previewImage: body.previewImage });
        response.status(HttpStatus.CREATED);
    }

    @ApiOkResponse({
        description: 'Get preview image for a game map',
        type: GameMapPreviewResponseDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist or has no preview image',
    })
    @ApiNoContentResponse({
        description: 'Return NO_CONTENT http status if game map has no preview image',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @Get('/:id/preview')
    async getGameMapPreviewImage(@Param('id') id: string, @Res() response: Response) {
        const previewImageDto: GameMapPreviewResponseDto = await this.gameMapService.getGameMapPreviewImage(id);

        if (!previewImageDto) {
            return response.status(HttpStatus.NO_CONTENT);
        }

        response.status(HttpStatus.OK).json(previewImageDto);
    }
}
