export const ERROR_DESCRIPTION_INVALID = 'The game description must contain at least one non-null character.';
export const ERROR_MAP_NOT_CONNECTED = 'All terrain tiles should be connected to each other.';
export const ERROR_INVALID_START_POINT_PLACEMENT = 'Each starting point should be placed on a terrain tile.';
export const ERROR_INVALID_DOOR_PLACEMENT = 'Each door must be placed between two walls on the same axis.';
export const ERROR_INVALID_SANCTUARY_TILE_TYPE = 'A sanctuary must be placed on a terrain tile.';
export const ERROR_INACCESSIBLE_SANCTUARY = 'Each sanctuary must have at least one reachable adjacent tile.';
export const ERROR_INVALID_SANCTUARY_TILES = 'A sanctuary must be composed of adjacent tiles of a valid type.';
export const ERROR_INVALID_FLAG_PLACEMENT =
    'The flag must be placed on a terrain tile and be accessible from at least one starting point.';
export const ERROR_NO_FLAG = 'A flag must be present for the Capture the Flag game type.';
export const ERROR_TOO_MANY_FLAGS = 'There can only be one flag for the Capture the Flag game type.';
export const ERROR_UNEXPECTED_FLAGS = 'Flags are not allowed for this game type.';
export const ERROR_NO_OBJECT_ON_DOOR = 'There cannot be objects on a door.';
export const ERROR_SIDE_BY_SIDE_DOORS = 'There cannot be side-by-side doors.';
