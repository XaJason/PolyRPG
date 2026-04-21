import { GAME_MAP_NOT_FOUND_MESSAGE } from '@app/constants/game-map-errors.constants';
import { HTTP_CACHE_CONTROL_VALUES, HTTP_CACHE_HEADERS, HTTP_CACHE_WILDCARD_ETAG } from '@app/constants/http-cache.constants';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapVisibilityDto } from '@app/model/dto/game-map/game-map-visibility.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { MAX_PREVIEW_IMAGE_SIZE_BYTES } from '@common/common.constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import {
    BadRequestException,
    Body,
    Controller,
    Delete,
    Get,
    Headers,
    HttpCode,
    HttpStatus,
    NotFoundException,
    Param,
    Patch,
    Post,
    Put,
    Query,
    Req,
    Res,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
    ApiBadRequestResponse,
    ApiConflictResponse,
    ApiConsumes,
    ApiCreatedResponse,
    ApiInternalServerErrorResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiQuery,
    ApiTags,
} from '@nestjs/swagger';
import { createHash } from 'crypto';
import { Request, Response } from 'express';

interface UploadedPreviewFile {
    buffer: Buffer;
    mimetype: string;
    size: number;
}

@ApiTags('Game Map')
@Controller('game-map')
export class GameMapController {
    constructor(private readonly gameMapService: GameMapService) {}

    @ApiOperation({ summary: 'Get all game maps or filter by criteria' })
    @ApiOkResponse({ type: GameMapInfoDto, isArray: true })
    @ApiNoContentResponse({ description: 'Return NO_CONTENT http status if no game maps are found' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @ApiQuery({ name: 'gameType', required: false, type: String })
    @ApiQuery({ name: 'mapSize', required: false, type: String })
    @ApiQuery({ name: 'isVisible', required: false, type: Boolean })
    @HttpCode(HttpStatus.OK)
    @Get('/')
    async getAllGameMaps(
        @Query() query: Record<string, unknown>,
        @Headers(HTTP_CACHE_HEADERS.ifNoneMatch) ifNoneMatch: string | undefined,
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ): Promise<GameMapInfoDto[] | null> {
        const origin = this.resolveRequestOrigin(request);
        const filters = this.extractFiltersFromQuery(query);
        const gameMaps = filters ? await this.gameMapService.getGameMapsByFilter(filters, origin) : await this.gameMapService.getAllGameMaps(origin);
        const etag = this.computeWeakEtag(gameMaps);

        response.setHeader(HTTP_CACHE_HEADERS.eTag, etag);
        response.setHeader(HTTP_CACHE_HEADERS.cacheControl, HTTP_CACHE_CONTROL_VALUES.revalidate);

        if (this.isMatchingEtag(ifNoneMatch, etag)) {
            response.status(HttpStatus.NOT_MODIFIED);
            return null;
        }

        return gameMaps;
    }

    @ApiOkResponse({ description: 'Get template map for a given map size', type: GameMapTemplateDto })
    @ApiBadRequestResponse({ description: 'Return BAD_REQUEST http status if map size is invalid' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @ApiQuery({ name: 'mapSize', required: true, type: String })
    @ApiQuery({ name: 'gameType', required: true, type: String })
    @HttpCode(HttpStatus.OK)
    @Get('/template')
    async getTemplateGameMap(@Query('mapSize') mapSize: MapSize, @Query('gameType') gameType: GameType): Promise<GameMapTemplateDto> {
        return this.gameMapService.getTemplateGameMap(mapSize, gameType);
    }

    @ApiOkResponse({ description: 'Get a specific game map by id', type: GameMapDto })
    @ApiNotFoundResponse({ description: 'Return NotFound http status if game map with given id does not exist' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @HttpCode(HttpStatus.OK)
    @Get('/:id')
    async getGameMap(@Param('id') id: string, @Req() request: Request): Promise<GameMapDto> {
        const gameMap = await this.gameMapService.getGameMap(id, this.resolveRequestOrigin(request));

        if (gameMap === null) {
            throw new NotFoundException(GAME_MAP_NOT_FOUND_MESSAGE);
        }

        return gameMap;
    }

    @ApiCreatedResponse({ description: 'Create a new game map' })
    @ApiBadRequestResponse({ description: 'Return BAD_REQUEST http status if creation data is invalid' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @HttpCode(HttpStatus.CREATED)
    @Post('/')
    @ApiConflictResponse({ description: 'Return Conflict http status if a game map with the same name already exists' })
    async createGameMap(@Body() createGameMapDto: CreateGameMapDto): Promise<{ id: string }> {
        const newGameMapId = await this.gameMapService.addGameMap(createGameMapDto);
        return { id: newGameMapId };
    }

    @ApiOkResponse({ description: 'Set visibility of a game map by id' })
    @ApiBadRequestResponse({ description: 'Return BAD_REQUEST http status if id or new visibility data is invalid' })
    @ApiNotFoundResponse({ description: 'Return NotFound http status if game map with given id does not exist' })
    @ApiConflictResponse({ description: 'Return Conflict http status if new game map name already exists' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @HttpCode(HttpStatus.OK)
    @Patch('/:id/visibility')
    async setGameMapVisibility(@Param('id') id: string, @Body() body: GameMapVisibilityDto): Promise<void> {
        await this.gameMapService.setGameMapVisibility(id, body.isVisible);
    }

    @ApiNoContentResponse({ description: 'Delete a game map by id' })
    @ApiNotFoundResponse({ description: 'Return NotFound http status if game map with given id does not exist' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @HttpCode(HttpStatus.NO_CONTENT)
    @Delete('/:id')
    async deleteGameMap(@Param('id') id: string): Promise<void> {
        await this.gameMapService.deleteGameMap(id);
    }

    @ApiOkResponse({ description: 'Modify an existing game map' })
    @ApiNotFoundResponse({ description: 'Return NotFound http status if game map with given id does not exist' })
    @ApiBadRequestResponse({ description: 'Return BAD_REQUEST http status if update data is invalid' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @HttpCode(HttpStatus.OK)
    @Put('/:id')
    async modifyGameMap(@Param('id') id: string, @Body() updateGameMapDto: UpdateGameMapDto): Promise<void> {
        updateGameMapDto.id = id;
        updateGameMapDto.isVisible = false;
        await this.gameMapService.modifyGameMap(updateGameMapDto);
    }

    @ApiConsumes('multipart/form-data')
    @ApiCreatedResponse({ description: 'Upload a preview image file for a game map' })
    @ApiNotFoundResponse({ description: 'Return NotFound http status if game map with given id does not exist' })
    @ApiBadRequestResponse({ description: 'Return BAD_REQUEST http status if preview file data is invalid' })
    @ApiInternalServerErrorResponse({ description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred' })
    @HttpCode(HttpStatus.CREATED)
    @UseInterceptors(FileInterceptor('previewImage'))
    @Put('/:id/preview')
    async setGameMapPreviewImage(
        @Param('id') id: string,
        @UploadedFile() file: UploadedPreviewFile | undefined,
        @Req() request: Request,
    ): Promise<{ previewUrl: string; previewVersion: string }> {
        return this.uploadPreviewFile(id, file, request);
    }

    private async uploadPreviewFile(
        id: string,
        file: UploadedPreviewFile | undefined,
        request: Request,
    ): Promise<{ previewUrl: string; previewVersion: string }> {
        if (!file) {
            throw new BadRequestException('Le fichier de prévisualisation est manquant.');
        }

        this.validatePreviewFileSize(file.size);

        const previewMetadata = await this.gameMapService.setGameMapPreviewFile({
            id,
            fileBuffer: file.buffer,
            mimeType: file.mimetype,
            origin: this.resolveRequestOrigin(request),
        });

        return {
            previewUrl: previewMetadata.previewUrl,
            previewVersion: previewMetadata.previewVersion,
        };
    }

    private validatePreviewFileSize(fileSize: number): void {
        if (fileSize > MAX_PREVIEW_IMAGE_SIZE_BYTES) {
            throw new BadRequestException(`L'image de prévisualisation ne doit pas dépasser ${MAX_PREVIEW_IMAGE_SIZE_BYTES} octets.`);
        }
    }

    private computeWeakEtag(gameMaps: GameMapInfoDto[]): string {
        const hash = createHash('sha256').update(JSON.stringify(gameMaps)).digest('base64url');
        return `W/"${hash}"`;
    }

    private extractFiltersFromQuery(query: Record<string, unknown>): GameMapFilters {
        const filters: GameMapFilters = {};

        if (typeof query.gameType === 'string' && query.gameType) {
            filters.gameType = query.gameType;
        }

        if (typeof query.mapSize === 'string' && query.mapSize) {
            filters.mapSize = query.mapSize;
        }

        const isVisible = this.parseIsVisibleQueryValue(query.isVisible);
        if (isVisible !== undefined) {
            filters.isVisible = isVisible;
        }

        return filters;
    }

    private parseIsVisibleQueryValue(value: unknown): boolean | undefined {
        if (typeof value === 'boolean') {
            return value;
        }

        if (value === 'true') {
            return true;
        }

        if (value === 'false') {
            return false;
        }

        return undefined;
    }

    private isMatchingEtag(ifNoneMatch: string | undefined, currentEtag: string): boolean {
        if (!ifNoneMatch) {
            return false;
        }

        const normalizedCurrentEtag = this.normalizeEtag(currentEtag);
        const candidateEtags = ifNoneMatch.split(',').map((value) => value.trim());

        return candidateEtags.some((candidateEtag) => {
            if (candidateEtag === HTTP_CACHE_WILDCARD_ETAG) {
                return true;
            }

            return this.normalizeEtag(candidateEtag) === normalizedCurrentEtag;
        });
    }

    private normalizeEtag(eTag: string): string {
        return eTag.startsWith('W/') ? eTag.slice(2).trim() : eTag.trim();
    }

    private resolveRequestOrigin(request: Request): string | undefined {
        const host = request.get('host');
        if (!host) {
            return undefined;
        }

        return `${request.protocol}://${host}`;
    }
}
