import { TurnTimeService } from '@app/services/turn/turn-time/turn-time.service';
import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';

@Injectable()
export class TurnTimeFactoryService {
    constructor(private readonly moduleRef: ModuleRef) {}

    async create(gameId: string): Promise<TurnTimeService> {
        const turnTimeService = await this.moduleRef.create(TurnTimeService);
        turnTimeService.initialize(gameId);
        return turnTimeService;
    }
}
