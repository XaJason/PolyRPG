import { CreateGameMapDto, CreateGameMapResponseDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { Body, Controller, Delete, Get, HttpStatus, Param, Post, Put, Query, Res } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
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
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if request failed',
    })
    @ApiQuery({ name: 'gameType', required: false, type: String })
    @ApiQuery({ name: 'mapSize', required: false, type: String })
    @ApiQuery({ name: 'visibility', required: false, type: Boolean })
    @Get('/')
    async getAllGameMaps(
        @Query('gameType') gameType: string,
        @Query('mapSize') mapSize: string,
        @Query('visibility') visibility: boolean,
        @Res() response: Response,
    ) {
        try {
            const filters: GameMapFilters = {};
            if (gameType) filters.gameType = gameType;
            if (mapSize) filters.mapSize = mapSize;
            if (visibility !== undefined) filters.visibility = visibility;

            const gameMaps: GameMapInfoDto[] = Object.keys(filters).length
                ? await this.gameMapService.getGameMapsByFilter(filters)
                : await this.gameMapService.getAllGameMaps();

            response.status(HttpStatus.OK).json(gameMaps);
        } catch (error) {
            response.status(HttpStatus.NOT_FOUND).json({ message: error });
        }
    }

    @ApiOkResponse({
        description: 'Get a specific game map by id',
        type: GameMapDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @Get('/:id')
    async getGameMap(@Param('id') id: string, @Res() response: Response) {
        try {
            const gameMap: GameMapDto = await this.gameMapService.getGameMap(id);
            response.status(HttpStatus.OK).json(gameMap);
        } catch (error) {
            response.status(HttpStatus.NOT_FOUND).json({ message: error });
        }
    }

    @ApiCreatedResponse({
        description: 'Create a new game map',
        type: CreateGameMapResponseDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if an error occurred',
    })
    @Post('/')
    async createGameMap(@Body() createGameMapDto: CreateGameMapDto, @Res() response: Response) {
        try {
            const newGameMapId: string = await this.gameMapService.addGameMap(createGameMapDto);
            response.status(HttpStatus.CREATED).json({ id: newGameMapId });
        } catch (error) {
            response.status(HttpStatus.NOT_FOUND).json({ message: error });
        }
    }

    @ApiNoContentResponse({
        description: 'Delete a game map by id',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @Delete('/:id')
    async deleteGameMap(@Param('id') id: string, @Res() response: Response) {
        try {
            await this.gameMapService.deleteGameMap(id);
            response.status(HttpStatus.NO_CONTENT).send();
        } catch (error) {
            response.status(HttpStatus.NOT_FOUND).json({ message: error });
        }
    }

    @ApiOkResponse({
        description: 'Modify an existing game map',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist',
    })
    @Put('/:id')
    async modifyGameMap(@Param('id') id: string, @Body() updateGameMapDto: UpdateGameMapDto, @Res() response: Response) {
        try {
            updateGameMapDto.id = id;
            await this.gameMapService.modifyGameMap(updateGameMapDto);
            response.status(HttpStatus.OK).send();
        } catch (error) {
            let httpStatusCode = HttpStatus.INTERNAL_SERVER_ERROR;
            if (error.includes('invalid')) httpStatusCode = HttpStatus.BAD_REQUEST;
            else if (error.includes('not find')) httpStatusCode = HttpStatus.NOT_FOUND;
            response.status(httpStatusCode).json({ message: error });
        }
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
    @Post('/:id/preview')
    async setGameMapPreviewImage(@Param('id') id: string, @Body() body: { previewImage: string }, @Res() response: Response) {
        try {
            await this.gameMapService.setGameMapPreviewImage({ id, previewImage: body.previewImage });
            response.status(HttpStatus.CREATED).send();
        } catch (error) {
            let httpStatusCode = HttpStatus.INTERNAL_SERVER_ERROR;
            if (error.includes('invalid')) httpStatusCode = HttpStatus.BAD_REQUEST;
            else if (error.includes('not find')) httpStatusCode = HttpStatus.NOT_FOUND;
            response.status(httpStatusCode).json({ message: error });
        }
    }

    @ApiOkResponse({
        description: 'Get preview image for a game map',
        type: PreviewGameMapDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if game map with given id does not exist or has no preview image',
    })
    @ApiNoContentResponse({
        description: 'Return NO_CONTENT http status if game map has no preview image',
    })
    @Get('/:id/preview')
    async getGameMapPreviewImage(@Param('id') id: string, @Res() response: Response) {
        try {
            const previewImageDto: PreviewGameMapDto = await this.gameMapService.getGameMapPreviewImage(id);
            response.status(HttpStatus.OK).json(previewImageDto);
        } catch (error) {
            let httpStatusCode = HttpStatus.NOT_FOUND;
            if (error.includes('does not have')) httpStatusCode = HttpStatus.NO_CONTENT;
            response.status(httpStatusCode).json({ message: error });
        }
    }
}
