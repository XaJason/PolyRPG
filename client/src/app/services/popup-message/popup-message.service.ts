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

    public showPopup(message: string) {
        this.snackBar.open(message, '', SNACKBAR_CONFIG);
    }

    public dismissPopup() {
        this.snackBar.dismiss();
    }
}
