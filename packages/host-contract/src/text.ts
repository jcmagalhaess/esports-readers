/**
 * Validação do texto que atravessa a fronteira Host ↔ Remote.
 *
 * O host interpola esses valores como texto — a interpolação do Angular já
 * escapa HTML. O que resta não é XSS, é o que *parece* inofensivo: caracteres
 * de controle que quebram log, e marcas bidirecionais que fazem um rótulo
 * renderizar na tela diferente do que está no código-fonte. Um `title` de
 * remote com U+202E lê de trás para frente e pode se passar por outro jogo.
 *
 * A política é **rejeitar, não higienizar**: um manifesto recusado cai no
 * fallback visível do host e o autor do remote conserta. Higienizar em silêncio
 * entrega uma tela errada que ninguém percebe. A exceção é `searchQuery`, que
 * vem do usuário e precisa funcionar — essa é normalizada.
 */

/** C0 e C1. Nem `\n` nem `\t` têm uso em rótulo de uma linha. */
const CONTROL_CHARS = '\\u0000-\\u001F\\u007F-\\u009F';

/**
 * U+200E/200F: marcas LRM/RLM.
 * U+202A–U+202E: embedding e override bidirecional.
 * U+2066–U+2069: isolates.
 */
const BIDI_CHARS = '\\u200E\\u200F\\u202A-\\u202E\\u2066-\\u2069';

/** Separadores de linha e parágrafo Unicode, que o bloco C0 não cobre. */
const LINE_SEPARATORS = '\\u2028\\u2029';

/**
 * Marcação de HTML.
 *
 * Isto **não** é a defesa contra XSS — quem escapa é a interpolação do Angular,
 * no ponto de render. É tripwire: `<` e `>` não têm uso legítimo em nome de
 * jogo ou rótulo de aba, então um manifesto que os traz está quebrado ou é
 * hostil, e vale recusar antes que algum dia o valor encoste num `[innerHTML]`,
 * num atributo `title=` ou num log que não escapa.
 */
const MARKUP_CHARS = '<>';

const UNSAFE_TEXT = new RegExp(`[${CONTROL_CHARS}${BIDI_CHARS}${LINE_SEPARATORS}${MARKUP_CHARS}]`);

/**
 * `searchQuery` vem do usuário e precisa funcionar: `<` digitado numa busca é
 * texto, não ataque. Aqui só se remove o invisível, sem a regra de markup.
 */
const UNSAFE_QUERY_GLOBAL = new RegExp(
  `[${CONTROL_CHARS}${BIDI_CHARS}${LINE_SEPARATORS}]`,
  'g'
);

/** Runs de espaço viram um só, para que a query seja previsível. */
const WHITESPACE_RUN = /\s+/g;

/**
 * Segmento de URL seguro: minúsculas, dígitos e hífen, começando por
 * alfanumérico.
 *
 * Restritivo de propósito. `tabs[].id` e os comandos de `navigate()` viram
 * caminho; esta forma não consegue expressar `..`, `/`, `:` nem `%2e%2e`, o que
 * fecha traversal e esquemas (`javascript:`, `data:`) por construção, em vez de
 * por lista de bloqueio.
 */
const SAFE_SEGMENT = /^[a-z0-9][a-z0-9-]*$/;

/** Texto exibível de uma linha, dentro do limite, sem controle nem bidi. */
export function isSafeText(value: unknown, maxLength: number): value is string {
  if (typeof value !== 'string') return false;

  const trimmed = value.trim();

  if (trimmed.length === 0 || trimmed.length > maxLength) return false;

  return !UNSAFE_TEXT.test(trimmed);
}

export function isSafeRouteSegment(value: unknown, maxLength: number): value is string {
  if (typeof value !== 'string') return false;

  return value.length > 0 && value.length <= maxLength && SAFE_SEGMENT.test(value);
}

/**
 * Normalização de `searchQuery` na entrada do host.
 *
 * Não escapa HTML — quem faz isso é a interpolação do Angular, no ponto de
 * render. Aqui só se remove o que não deveria existir numa busca de uma linha e
 * se corta no limite, para que o remote receba sempre uma string previsível.
 */
export function normalizeSearchQuery(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';

  return value
    .replace(UNSAFE_QUERY_GLOBAL, '')
    .replace(WHITESPACE_RUN, ' ')
    .trim()
    .slice(0, maxLength);
}
