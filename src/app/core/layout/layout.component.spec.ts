import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';

import { LayoutComponent } from './layout.component';

/**
 * Casca numa viewport estreita, com um conteúdo largo demais projetado dentro.
 *
 * É o cenário de celular com tabela do remote: 375px de tela, 2000px de
 * conteúdo. Roda em Chrome de verdade, então o CSS da casca vale aqui — é o
 * que torna o teste capaz de ver um bug de layout.
 */
@Component({
  selector: 'app-narrow-host',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [LayoutComponent],
  template: '<app-layout><div class="conteudo-largo"></div></app-layout>',
  styles: `
    :host { display: block; width: 375px; }
    .conteudo-largo { width: 2000px; height: 20px; }
  `,
})
class NarrowHostComponent {}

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

  /**
   * O conteúdo do remote não pode decidir a largura da casca.
   *
   * O modo de falha é silencioso e foi real: o track implícito do grid tem
   * mínimo `min-content`, então uma tabela larga **empurrava** a coluna e
   * levava header, rail e outlet junto. Como a casca é `overflow: hidden`,
   * isso não virava barra de rolagem — virava conteúdo cortado, fora de
   * alcance, sem erro nenhum para explicar. Em 375px reais a casca media 728.
   */
  it('não deixa conteúdo largo do shell esticar a casca', () => {
    const narrow = TestBed.createComponent(NarrowHostComponent);

    narrow.detectChanges();

    const raiz: HTMLElement = narrow.nativeElement;
    const layout = raiz.querySelector<HTMLElement>('app-layout')!;
    const outlet = raiz.querySelector<HTMLElement>('.l-main__outlet')!;

    expect(layout.clientWidth).toBe(375);
    // `scrollWidth`, e não `clientWidth`: é ele que denuncia o transbordo que
    // o `overflow: hidden` esconde.
    expect(layout.scrollWidth)
      .withContext('a casca transbordou a viewport')
      .toBeLessThanOrEqual(layout.clientWidth + 1);
    expect(outlet.clientWidth).toBeLessThanOrEqual(375);

    // O conteúdo largo continua alcançável: ele rola dentro do outlet, em vez
    // de ser cortado pela casca.
    expect(outlet.scrollWidth).toBeGreaterThan(outlet.clientWidth);

    narrow.destroy();
  });

  it('abre com um skip link apontando para o conteúdo', () => {
    const skip = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.esr-skip-link');

    // Precisa ser o primeiro focável da página, senão quem usa teclado
    // atravessa header e rail inteiros antes de chegar ao shell.
    expect(skip).toBeTruthy();
    expect(skip!.getAttribute('href')).toBe('#conteudo');
  });
});
