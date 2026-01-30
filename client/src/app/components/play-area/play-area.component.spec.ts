import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlayAreaComponent } from '@app/components/play-area/play-area.component';

describe('PlayAreaComponent', () => {
    let component: PlayAreaComponent;
    let fixture: ComponentFixture<PlayAreaComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [PlayAreaComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(PlayAreaComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('buttonDetect should modify the buttonPressed variable', () => {
        const expectedKey = 'a';
        const buttonEvent = {
            key: expectedKey,
        } as KeyboardEvent;
        component.buttonDetect(buttonEvent);
        expect(component.buttonPressed).toEqual(expectedKey);
    });

    it('mouseHitDetect should handle left click without error', () => {
        const mockEvent = { button: 0 } as MouseEvent;
        expect(() => component.mouseHitDetect(mockEvent)).not.toThrow();
    });

    it('mouseHitDetect should handle right click without error', () => {
        const mockEvent = { button: 2 } as MouseEvent;
        expect(() => component.mouseHitDetect(mockEvent)).not.toThrow();
    });

    it('formattedTime should have initial value 00:00', () => {
        expect(component.formattedTime()).toEqual('00:00');
    });

    it('timerExpired should have initial value false', () => {
        expect(component.timerExpired()).toBeFalse();
    });
});
