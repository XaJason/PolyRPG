import { DeleteAction } from '@app/enums/delete-action.enum';

export interface DeleteActionData {
    selectedAction: DeleteAction;
    id: string;
}
