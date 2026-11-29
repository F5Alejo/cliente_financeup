import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CentroAyudaConponent } from './centro-ayuda';

describe('CentroAyuda', () => {
  let component: CentroAyudaConponent;
  let fixture: ComponentFixture<CentroAyudaConponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CentroAyudaConponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    })
    .compileComponents();

    fixture = TestBed.createComponent(CentroAyudaConponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
