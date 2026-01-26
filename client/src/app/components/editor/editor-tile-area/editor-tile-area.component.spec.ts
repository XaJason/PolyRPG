import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditorTileAreaComponent } from './editor-tile-area.component';

describe('EditorTileAreaComponent', () => {
    let component: EditorTileAreaComponent;
    let fixture: ComponentFixture<EditorTileAreaComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [EditorTileAreaComponent],
        }).compileComponents();

        fixture = TestBed.createComponent(EditorTileAreaComponent);
        component = fixture.componentInstance;
        await fixture.whenStable();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
