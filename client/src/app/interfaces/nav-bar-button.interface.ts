export interface NavBarButton {
    icon: string;
    label?: string;
    disabled?: boolean | (() => boolean);
    action: () => void;
}
