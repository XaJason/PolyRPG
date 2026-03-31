export interface NavBarButton {
    id: number;
    icon: string;
    label?: string;
    disabled?: boolean;
    action: () => void;
}
