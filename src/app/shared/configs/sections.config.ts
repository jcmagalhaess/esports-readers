/**
 * Seções que o Host publica na barra superior.
 *
 * São do **Host**, não do remote: a barra existe antes de qualquer remote
 * carregar e continua de pé se o remote cair. O remote declara no seu
 * `manifest.tabs` **quais** destas ele implementa — é isso que diferencia
 * "seção que este jogo não tem" de "seção que não existe".
 *
 * O `id` entra na URL (`/valorant/live-play`), então precisa ser um segmento de
 * rota seguro: minúsculas, dígitos e hífen.
 *
 * **`id` e `label` não andam juntos de propósito.** O rótulo é português,
 * porque é o que a pessoa lê; o `id` continua em inglês porque é endereço —
 * entra na URL, no `manifest.tabs` do remote e no mapa de aliases de rota.
 * Traduzir o `id` quebraria link salvo, os quatro remotes e o contrato, e não
 * mudaria uma letra na tela.
 */
export interface Section {
  readonly id: string;
  /**
   * Rótulo na barra, em português. Em caixa alta por CSS, não aqui.
   *
   * Livre para mudar: não atravessa a fronteira da federação nem a URL.
   */
  readonly label: string;
  /**
   * Classe do FontAwesome, sem o `fa-solid`.
   *
   * Puramente decorativo (`aria-hidden`): o rótulo ao lado já nomeia a seção.
   * O ícone existe para dar âncora visual numa barra de seis pílulas quase do
   * mesmo tamanho, onde só texto em caixa alta vira um paredão.
   */
  readonly icon: string;
  /** Lido por leitor de tela, onde a sigla sozinha não se explica. */
  readonly description: string;
}

export const SECTIONS: readonly Section[] = [
  {
    id: 'schedule',
    label: 'Agenda',
    icon: 'fa-calendar-days',
    description: 'Agenda de partidas',
  },
  {
    id: 'events',
    label: 'Eventos',
    icon: 'fa-trophy',
    description: 'Eventos do jogo selecionado: em andamento, em breve e finalizados',
  },
  {
    id: 'live-play',
    label: 'Ao Vivo',
    icon: 'fa-tower-broadcast',
    description: 'Séries ao vivo',
  },
  {
    id: 'statistics',
    label: 'Estatísticas',
    icon: 'fa-chart-column',
    description: 'Tabela comparativa de jogadores',
  },
  {
    id: 'ranking',
    label: 'Ranking',
    icon: 'fa-medal',
    description: 'Ranking global de times',
  },
  {
    id: 'compare',
    label: 'Comparar',
    icon: 'fa-right-left',
    description: 'Comparador de lines entre times ou entre splits do mesmo time',
  },
];

const BY_ID = new Map<string, Section>(SECTIONS.map((section) => [section.id, section]));

export function sectionById(id: string | undefined): Section | null {
  return (id && BY_ID.get(id)) || null;
}

export const DEFAULT_SECTION = SECTIONS[0]!;
