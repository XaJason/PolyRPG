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
    LobbyNotification = 'lobbyNotification',

    // Game Session Room (game-{gameId})
    JoinGameRoom = 'joinGameRoom',
    GameJoined = 'gameJoined',
    PlayerJoined = 'playerJoined',
    PlayerKick = 'playerKick',
    PlayerDisconnected = 'playerDisconnected',
    ClosedGameRoom = 'closedGameRoom',

    // Chat room (chat-{gameId})
    JoinChatRoom = 'joinChatRoom',
    SendMessage = 'sendMessage',
    MessageReceived = 'messageReceived',

    // Game Client Events
    PlayerMove = 'playerMove',
    PlayerAttack = 'playerAttack',
    EndTurn = 'endTurn',
    Teleport = 'teleport',
    SetDebugMode = 'setDebugMode',
    StartGame = 'startGame',
    ChoosePosture = 'choosePosture',
    DoorToggle = 'doorToggle',
    SanctuaryInteract = 'sanctuaryInteract',
    RequestFlagTransfer = 'requestFlagTransfer',
    RespondFlagTransfer = 'respondFlagTransfer',

    // Game Server Events
    GameStarting = 'gameStarting',
    GameStarted = 'gameStarted',
    PlayerMoved = 'playerMoved',
    PlayerAttacked = 'playerAttacked',
    TurnStarting = 'turnStarting',
    TurnStarted = 'turnStarted',
    TurnEnded = 'turnEnded',
    PlayerTeleported = 'playerTeleported',
    PlayerLeft = 'playerLeft',
    CountdownInfo = 'CountdownInfo',
    DebugInfo = 'debugInfo',
    GameOver = 'gameOver',
    GameCancelled = 'gameCancelled',
    Moves = 'moves',
    Log = 'log',
    CombatInitialized = 'combatInitialized',
    CombatInfo = 'combatInfo',
    CombatNextRound = 'combatNextRound',
    CombatCountdownInfo = 'combatClockInfo',
    CombatEnded = 'combatEnded',
    CombatFinalResults = 'combatFinalResults',
    ActionResultMessage = 'actionResultMessage',
    FlagTransferRequested = 'flagTransferRequested',
    FlagTransferred = 'flagTransferred',
    FlagTransferRefused = 'flagTransferRefused',
    FlagDropped = 'flagDropped',
}
