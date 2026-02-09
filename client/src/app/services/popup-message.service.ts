import { inject, Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

// Popup configuration
const SNACKBAR_CONFIG: MatSnackBarConfig = {
    horizontalPosition: 'end',
    verticalPosition: 'bottom',
    duration: 5000,
};

@Injectable({
    providedIn: 'root',
})
export class PopupMessageService {
    private snackBar = inject(MatSnackBar);

    showPopup(message: string) {
        this.snackBar.open(message, '', SNACKBAR_CONFIG);
    }

    dismissPopup() {
        this.snackBar.dismiss();
    }
}
