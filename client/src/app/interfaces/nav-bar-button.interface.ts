export interface NavBarButton {
    id: number;
    icon: string;
    label?: string;
    disabled?: boolean;
    disabledTooltip?: string;
    action: () => void;
}
