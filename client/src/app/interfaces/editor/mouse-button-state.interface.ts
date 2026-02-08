export interface MouseButtonState {
    isLeftClickDown: boolean;
    isRightClickDown: boolean;
    isShiftDown: boolean;
}

//https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent/buttons
export enum MouseButtonMask {
    None = 0,
    Left = 1,
    Right = 2,
    Middle = 4,
    Back = 8,
    Forward = 16,
}
