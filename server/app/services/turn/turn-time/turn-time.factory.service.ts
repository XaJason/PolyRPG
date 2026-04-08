import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnTimeService } from '@app/services/turn/turn-time/turn-time.service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class TurnTimeFactoryService {
    constructor(private readonly socketEmitService: SocketEmitService) {}

    create(gameId: string): TurnTimeService {
        return new TurnTimeService(gameId, this.socketEmitService);
    }
}
