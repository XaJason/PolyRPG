export enum SocketEvents {
    // Game Map Room
    JoinGameMapRoom = 'joinGameMapRoom',
    GameMapUpdated = 'gameMapUpdated',

    // Available Games Room
    JoinAvailableGamesRoom = 'joinAvailableGamesRoom',
    AvailableGamesUpdated = 'availableGamesUpdated',

    // Lobby Room (lobby-{gameId})
    JoinGameLobbyRoom = 'joinGameLobbyRoom',
    TakenAvatars = 'takenAvatars',
    AvatarTaken = 'avatarTaken',
    AvatarReleased = 'avatarReleased',
    GameStateChanged = 'gameStateChanged',

    // Game Session Room (game-{gameId})
    JoinGameRoom = 'joinGameRoom',
    PlayerJoined = 'playerJoined',
    PlayerKick = 'playerKick',
    PlayerDisconnected = 'playerDisconnected',
    ClosedGameRoom = 'closedGameRoom',

    // Chat room (chat-{gameId})
    JoinChatRoom = 'joinChatRoom',
    SendMessage = 'sendMessage',
    MessageReceived = 'messageReceived',

    // Game Events
    StartGame = 'startGame',
    GetMoves = 'getMoves',
    MovesReceived = 'movesReceived',
    GetTileInfo = 'getTileInfo',
    TileInfoReceived = 'tileInfoReceived',
    PlayerMove = 'playerMove',
    PlayerAttack = 'playerAttack',
    EndTurn = 'endTurn',
    TurnStarting = 'turnStarting',
    TurnActive = 'turnActive',
    TurnEnded = 'turnEnded',
    Idle = 'idle',
}
