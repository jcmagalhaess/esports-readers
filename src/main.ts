import { initFederation } from '@angular-architects/native-federation';
import { environment } from './environments/environment';

/**
 * Garante `ngDevMode` antes de qualquer módulo do Angular rodar.
 *
 * O bundle de desenvolvimento do `@angular/core` lê a global `ngDevMode` em
 * centenas de pontos **sem** a guarda `typeof`, entre eles o `signal()`. Quem
 * a define é o `initNgDevMode()`, e ele só é chamado de dentro de
 * `ɵɵdefineComponent` e `compileComponent` — ou seja, só depois que a primeira
 * definição de componente for avaliada. Qualquer código que construa um
 * serviço de root antes disso quebra com `ReferenceError: ngDevMode is not
 * defined`, e o stack aponta para a linha do `signal()`, que não é a culpada.
 *
 * Com a federação isso é mais fácil de acontecer do que num app comum, porque
 * o core vem de um bundle separado, carregado fora da ordem de import normal.
 *
 * `true` é o valor certo, e não `false`: a própria guarda do Angular
 * (`(typeof ngDevMode === 'undefined' || ngDevMode) && initNgDevMode()`) então
 * dispara e troca este booleano pelo objeto de contadores de verdade. Com
 * `false` as checagens de dev ficariam desligadas em silêncio.
 *
 * Só em dev: em produção o build substitui o identificador `ngDevMode` por
 * `false` em tempo de compilação, e nada lê esta global.
 */
if (!environment.production) {
  const globals = globalThis as Record<string, unknown>;

  globals['ngDevMode'] ??= true;
}

initFederation(environment.federationManifest)
  .catch(err => console.error(err))
  .then(_ => import('./bootstrap'))
  .catch(err => console.error(err));
