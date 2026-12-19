/**
 * Major do contrato Host ↔ Remote.
 *
 * O host compara este número com o `contractVersion` que o remote declara no
 * `./manifest` e **recusa** o remote quando diferem. É a única defesa contra um
 * remote publicado contra uma forma antiga do contrato: TypeScript não existe
 * em runtime, e os dois lados são compilados em repositórios diferentes.
 *
 * Incrementar aqui obriga a publicar os quatro remotes no mesmo ciclo.
 */
export const CONTRACT_VERSION = 1;

/** Fuso padrão do host. O remote nunca escolhe o seu. */
export const DEFAULT_TIMEZONE = 'America/Fortaleza';

/**
 * Limites de tamanho aplicados na fronteira.
 *
 * Não são preferência de layout: são o teto que impede um remote comprometido
 * (ou uma URL forjada) de empurrar megabytes para dentro do estado do host e
 * dos eventos de analytics.
 */
export const LIMITS = {
  /** `searchQuery` é um campo de busca, não um transporte de payload. */
  searchQueryMaxLength: 128,
  /** `manifest.title` cabe no rail lateral. */
  titleMaxLength: 48,
  /** `tabs[].label` cabe na topbar. */
  tabLabelMaxLength: 32,
  /** `tabs[].id` vira segmento de URL. */
  tabIdMaxLength: 32,
  /** Qualquer segmento passado a `navigate()`. */
  routeSegmentMaxLength: 32,
  /** `reportError().scope` — identificador de origem dentro do remote. */
  errorScopeMaxLength: 64,
  /** Mais abas que isso não cabem na topbar nem em tela de celular. */
  maxTabs: 12,
  /** Profundidade máxima de `navigate()` dentro do jogo. */
  maxNavigateSegments: 8,
  /** Mensagem de `reportError`, truncada antes de ir para o log. */
  errorMessageMaxLength: 512,
  /** Chaves em `track().payload`. */
  maxTrackPayloadKeys: 16,
} as const;
