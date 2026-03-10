export interface NavBarButton {
    icon: string;
    label?: string;
    disabled?: () => boolean;
    action: () => void;
}
