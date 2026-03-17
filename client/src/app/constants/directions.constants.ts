import { Direction } from '@common/enum/direction.enum';

export const WASD_DIRECTIONS: Record<string, Direction> = {
    /* eslint-disable @typescript-eslint/naming-convention -- These are key codes, not variable names https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/keyCode */
    KeyW: Direction.Up,
    KeyA: Direction.Left,
    KeyS: Direction.Down,
    KeyD: Direction.Right,
    /* eslint-enable @typescript-eslint/naming-convention */
};
