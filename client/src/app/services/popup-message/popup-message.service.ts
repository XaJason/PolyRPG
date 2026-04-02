import { inject, Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

// Popup configuration
const SNACKBAR_CONFIG: MatSnackBarConfig = {
    horizontalPosition: 'center',
    verticalPosition: 'top',
    duration: 3000,
};

@Injectable({
    providedIn: 'root',
})
export class PopupMessageService {
    private snackBar = inject(MatSnackBar);

    showPopup(message: string, config?: Partial<MatSnackBarConfig>): void {
        this.snackBar.open(message, '', { ...SNACKBAR_CONFIG, ...config });
    }

    showDismissablePopup(message: string, config?: Partial<MatSnackBarConfig>): void {
        this.snackBar.open(message, 'OK', { ...SNACKBAR_CONFIG, ...config });
    }

    dismissPopup(): void {
        this.snackBar.dismiss();
    }
}
