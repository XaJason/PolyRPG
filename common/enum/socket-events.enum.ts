export enum SocketEvents {
    // Core socket lifecycle
    Connect = 'connect',
    Disconnect = 'disconnect',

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

    // Game Client Events
    StartGame = 'startGame',
    PlayerMove = 'playerMove',
    PlayerAttack = 'playerAttack',
    EndTurn = 'endTurn',
    GiveUp = 'giveUp',
    GetMoves = 'getMoves',
    GetTileInfo = 'getTileInfo',
    ToggleDebug = 'toggleDebug',

    // Game Server Events
    GameStarted = 'gameStarted',
    PlayerMoved = 'playerMoved',
    PlayerAttacked = 'playerAttacked',
    TurnInfo = 'turnInfo',
    PlayerLeft = 'playerLeft',
    MovesInfo = 'movesInfo',
    TileInfo = 'tileInfo',
    CountdownInfo = 'CountdownInfo',
    DebugInfo = 'debugInfo',
    GameOver = 'gameOver',
}
