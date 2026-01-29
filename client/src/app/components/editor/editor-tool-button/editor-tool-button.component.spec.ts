import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditorToolButtonComponent } from './editor-tool-button.component';

describe('EditorToolButtonComponent', () => {
    let component: EditorToolButtonComponent;
    let fixture: ComponentFixture<EditorToolButtonComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [EditorToolButtonComponent],
        }).compileComponents();

        fixture = TestBed.createComponent(EditorToolButtonComponent);
        component = fixture.componentInstance;
        await fixture.whenStable();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
