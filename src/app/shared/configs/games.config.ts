import { GAME_IDS, type GameId } from '@esr/host-contract';

/**
 * Registro dos jogos da federação, do lado do host.
 *
 * Existe porque o `GameId` do contrato e o segmento de URL **não são a mesma
 * string**: o contrato usa `lol` e `r6`, mas as rotas usam `league-of-legends`
 * e `rainbow-six`. Sem este mapa, o host não consegue traduzir uma URL em
 * `GameId` nem o contrário.
 *
 * O slug é decisão do host — o remote declara só o `id`. Mudar um slug muda a
 * URL pública, não o contrato.
 */
export interface GameRoute {
  readonly id: GameId;
  /** Primeiro segmento da URL. */
  readonly slug: string;
  readonly label: string;
  /**
   * Sigla do jogo, usada no rail quando não há arte.
   *
   * Continua existindo mesmo com `icon`: é ela que mantém o jogo no rail
   * enquanto a arte não chega — foi o que já tirou o CS2 do rail uma vez, por
   * não haver `cs2.png`. Um jogo sem arte aparece com a sigla, não some.
   */
  readonly short: string;
  /**
   * Caminho da arte exibida no rail. Opcional de propósito (ver `short`).
   *
   * Absoluto: o rail é renderizado em rotas de dois segmentos
   * (`/valorant/schedule`), e um caminho relativo resolveria para
   * `/valorant/assets/...`.
   */
  readonly icon?: string;
  /** Chave no `federation.manifest*.json`. */
  readonly remoteName: string;
  /**
   * Nome do expose de rotas, sem o `./`.
   *
   * Separado do `id` porque o expose é PascalCase por convenção do remote
   * (`./Valorant`), enquanto o `id` do contrato é minúsculo.
   */
  readonly exposeName: string;
}

export const GAMES: readonly GameRoute[] = [
  { id: 'valorant', slug: 'valorant', label: 'Valorant', short: 'VAL', icon: '/assets/img/valorant.png', remoteName: 'esr-valorant', exposeName: 'Valorant' },
  { id: 'lol', slug: 'league-of-legends', label: 'League of Legends', short: 'LOL', icon: '/assets/img/league-of-legends.png', remoteName: 'esr-lol', exposeName: 'Lol' },
  { id: 'cs2', slug: 'cs2', label: 'Counter-Strike 2', short: 'CS2', icon: '/assets/img/cs2.png', remoteName: 'esr-cs2', exposeName: 'Cs2' },
  { id: 'r6', slug: 'rainbow-six', label: 'Rainbow Six', short: 'R6', icon: '/assets/img/rainbow-six.png', remoteName: 'esr-r6', exposeName: 'R6' },
];

const BY_SLUG = new Map<string, GameRoute>(GAMES.map((game) => [game.slug, game]));
const BY_ID = new Map<GameId, GameRoute>(GAMES.map((game) => [game.id, game]));

export function gameBySlug(slug: string | undefined): GameRoute | null {
  return (slug && BY_SLUG.get(slug)) || null;
}

export function gameById(id: GameId): GameRoute {
  const game = BY_ID.get(id);

  // `GAMES` cobre `GAME_IDS` por construção; esta guarda é o que transforma um
  // jogo novo esquecido aqui em erro imediato, e não em rota silenciosamente morta.
  if (!game) throw new Error(`[esr] jogo sem rota registrada: ${ id }`);

  return game;
}

// Falha no carregamento do módulo se alguém adicionar um GameId no contrato e
// esquecer de registrá-lo aqui.
if (GAMES.length !== GAME_IDS.length) {
  throw new Error(
    `[esr] GAMES (${ GAMES.length }) não cobre GAME_IDS (${ GAME_IDS.length }): registre o jogo novo em games.config.ts`
  );
}
