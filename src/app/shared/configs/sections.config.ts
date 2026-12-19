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
 */
export interface Section {
  readonly id: string;
  /** Rótulo na barra. Em caixa alta por CSS, não aqui. */
  readonly label: string;
  /** Lido por leitor de tela, onde a sigla sozinha não se explica. */
  readonly description: string;
}

export const SECTIONS: readonly Section[] = [
  {
    id: 'schedule',
    label: 'Schedule',
    description: 'Agenda de partidas',
  },
  {
    id: 'sports',
    label: 'Sports',
    description: 'Eventos do jogo selecionado: em andamento, em breve e finalizados',
  },
  {
    id: 'live-play',
    label: 'Live Play',
    description: 'Séries ao vivo',
  },
  {
    id: 'statistics',
    label: 'Statistics',
    description: 'Tabela comparativa de jogadores',
  },
  {
    id: 'ranking',
    label: 'Ranking',
    description: 'Ranking global de times',
  },
  {
    id: 'compare',
    label: 'Compare',
    description: 'Comparador de lines entre times ou entre splits do mesmo time',
  },
];

const BY_ID = new Map<string, Section>(SECTIONS.map((section) => [section.id, section]));

export function sectionById(id: string | undefined): Section | null {
  return (id && BY_ID.get(id)) || null;
}

export const DEFAULT_SECTION = SECTIONS[0]!;
