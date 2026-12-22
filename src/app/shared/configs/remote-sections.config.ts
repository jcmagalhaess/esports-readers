import { type GameId } from '@esr/host-contract';

/**
 * Tradução "seção do host" → "caminho de rota dentro do remote".
 *
 * Existe pelo mesmo motivo que `games.config.ts` traduz `GameId` em slug: o
 * vocabulário público da URL é decisão do **host**, e o remote é outro
 * repositório, com outro ciclo de deploy. O `esr-valorant` publicado hoje
 * roteia `event`, `live` e `stats`; o host publica `events`, `live-play` e
 * `statistics`. Sem esta tradução, metade das abas não casa com nenhuma rota
 * filha, o Router volta para o catch-all e três das seis seções caem no
 * `coming-soon` — com o remote no ar, carregado e funcionando.
 *
 * O alias é **compatibilidade, não contrato**: a forma certa é o remote
 * rotear pelo `id` da seção do host. Quando um remote passar a fazer isso, a
 * entrada correspondente sai daqui e nada mais muda — `withSectionAliases`
 * ignora alias de seção que o próprio remote já declara.
 *
 * Mapa vazio é a declaração de que o remote fala a língua do host.
 */
export type SectionAliases = Readonly<Record<string, string>>;

export const REMOTE_SECTION_ALIASES: Readonly<Record<GameId, SectionAliases>> = {
  valorant: {
    events: 'event',
    'live-play': 'live',
    statistics: 'stats',
  },
  lol: {},
  cs2: {},
  r6: {},
};

export function sectionAliasesFor(game: GameId): SectionAliases {
  return REMOTE_SECTION_ALIASES[game] ?? {};
}
