import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';

import { LayoutComponent } from './layout.component';

describe('LayoutComponent', () => {
  let component: LayoutComponent;
  let fixture: ComponentFixture<LayoutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideNoopAnimations(),
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(LayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('monta header, game rail e a região de conteúdo', () => {
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('app-header')).toBeTruthy();
    expect(el.querySelector('app-game-rail')).toBeTruthy();
    expect(el.querySelector('main#conteudo')).toBeTruthy();
  });

  it('não monta sidebar do host: o outlet é o único irmão da rail', () => {
    const el: HTMLElement = fixture.nativeElement;
    const main = el.querySelector('.l-main')!;

    // O shell renderiza a própria sidebar, escopada ao jogo. Uma segunda,
    // genérica, do host, duplicaria o conteúdo e comeria a largura do remote.
    expect(el.querySelector('app-sidebar')).toBeNull();
    expect(Array.from(main.children).map((c) => c.tagName.toLowerCase())).toEqual([
      'app-game-rail',
      'main',
    ]);
  });

  it('abre com um skip link apontando para o conteúdo', () => {
    const skip = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.esr-skip-link');

    // Precisa ser o primeiro focável da página, senão quem usa teclado
    // atravessa header e rail inteiros antes de chegar ao shell.
    expect(skip).toBeTruthy();
    expect(skip!.getAttribute('href')).toBe('#conteudo');
  });
});
