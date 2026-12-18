import type { Routes } from '@angular/router';
import { type GameId, isGameId } from './game-id.js';
import { isSafeRouteSegment, isSafeText } from './text.js';
import { CONTRACT_VERSION, LIMITS } from './version.js';

/** Aba que o remote publica na topbar do host. */
export interface RemoteTab {
  /** Entra na URL. Minúsculas, dígitos e hífen. */
  readonly id: string;
  /** Entra na tela. Texto puro, nunca HTML. */
  readonly label: string;
}

/**
 * O que o remote declara sobre si mesmo, exposto em `./manifest`.
 *
 * Tudo aqui é **entrada não confiável** do ponto de vista do host: vem por
 * rede, de um bundle construído em outro repositório, que pode estar
 * desatualizado ou comprometido.
 */
export interface RemoteManifest {
  /** Igual à chave do remote no `federation.manifest*.json`. */
  readonly id: GameId;
  /** Major do contrato implementada pelo remote. Precisa bater com o host. */
  readonly contractVersion: number;
  /** Rótulo exibido no game rail. */
  readonly title: string;
  readonly tabs: readonly RemoteTab[];
}

/** Forma do expose `./<Game>`: o remote entrega rotas, não um componente. */
export interface RemoteRoutesModule {
  readonly routes: Routes;
}

/** Forma do expose `./manifest`. */
export interface RemoteManifestModule {
  readonly manifest: RemoteManifest;
}

/**
 * Resultado da validação.
 *
 * Union em vez de exceção porque recusar um remote é um caminho **esperado** —
 * o host degrada para o fallback e segue de pé. Exceção aqui viraria um
 * `try/catch` em volta de cada carga, e um dia alguém esqueceria um.
 */
export type ManifestResult =
  | { readonly ok: true; readonly manifest: RemoteManifest }
  | { readonly ok: false; readonly reason: ManifestRejection };

export type ManifestRejection =
  | { readonly kind: 'not-an-object' }
  | { readonly kind: 'unknown-game-id'; readonly received: unknown }
  /** Jogo declarado não é o que o host pediu — manifesto trocado ou remote errado. */
  | { readonly kind: 'game-id-mismatch'; readonly expected: GameId; readonly received: GameId }
  | { readonly kind: 'contract-version-mismatch'; readonly expected: number; readonly received: unknown }
  | { readonly kind: 'invalid-title'; readonly received: unknown }
  | { readonly kind: 'invalid-tabs'; readonly detail: string };

/**
 * Valida em runtime o `./manifest` de um remote.
 *
 * @param value   O que veio do remote. Nada é assumido sobre a forma.
 * @param expected Jogo que o host pediu, para detectar manifesto trocado.
 */
export function parseRemoteManifest(value: unknown, expected: GameId): ManifestResult {
  if (typeof value !== 'object' || value === null) {
    return { ok: false, reason: { kind: 'not-an-object' } };
  }

  const candidate = value as Record<string, unknown>;

  if (!isGameId(candidate['id'])) {
    return { ok: false, reason: { kind: 'unknown-game-id', received: candidate['id'] } };
  }

  if (candidate['id'] !== expected) {
    return {
      ok: false,
      reason: { kind: 'game-id-mismatch', expected, received: candidate['id'] },
    };
  }

  if (candidate['contractVersion'] !== CONTRACT_VERSION) {
    return {
      ok: false,
      reason: {
        kind: 'contract-version-mismatch',
        expected: CONTRACT_VERSION,
        received: candidate['contractVersion'],
      },
    };
  }

  if (!isSafeText(candidate['title'], LIMITS.titleMaxLength)) {
    return { ok: false, reason: { kind: 'invalid-title', received: candidate['title'] } };
  }

  const tabs = parseTabs(candidate['tabs']);

  if (!tabs.ok) return { ok: false, reason: { kind: 'invalid-tabs', detail: tabs.detail } };

  return {
    ok: true,
    manifest: {
      id: candidate['id'],
      contractVersion: CONTRACT_VERSION,
      title: candidate['title'].trim(),
      tabs: tabs.value,
    },
  };
}

type TabsResult =
  | { readonly ok: true; readonly value: readonly RemoteTab[] }
  | { readonly ok: false; readonly detail: string };

function parseTabs(value: unknown): TabsResult {
  if (!Array.isArray(value)) return { ok: false, detail: 'tabs não é um array' };

  if (value.length > LIMITS.maxTabs) {
    return { ok: false, detail: `tabs acima do limite de ${LIMITS.maxTabs}` };
  }

  const parsed: RemoteTab[] = [];
  const seen = new Set<string>();

  for (const [index, entry] of value.entries()) {
    if (typeof entry !== 'object' || entry === null) {
      return { ok: false, detail: `tabs[${index}] não é um objeto` };
    }

    const tab = entry as Record<string, unknown>;

    if (!isSafeRouteSegment(tab['id'], LIMITS.tabIdMaxLength)) {
      return { ok: false, detail: `tabs[${index}].id não é um segmento de rota válido` };
    }

    if (!isSafeText(tab['label'], LIMITS.tabLabelMaxLength)) {
      return { ok: false, detail: `tabs[${index}].label não é um texto exibível válido` };
    }

    // Id duplicado tornaria a aba ativa ambígua, e a URL deixaria de identificar
    // uma tela só.
    if (seen.has(tab['id'])) {
      return { ok: false, detail: `tabs[${index}].id duplicado: ${tab['id']}` };
    }

    seen.add(tab['id']);
    parsed.push({ id: tab['id'], label: tab['label'].trim() });
  }

  return { ok: true, value: parsed };
}

/** Mensagem curta para log e para a tela de fallback. Sem dado do atacante solto. */
export function describeRejection(reason: ManifestRejection): string {
  switch (reason.kind) {
    case 'not-an-object':
      return 'o remote não devolveu um manifesto';
    case 'unknown-game-id':
      return 'o manifesto declara um jogo desconhecido';
    case 'game-id-mismatch':
      return `o manifesto é do jogo ${reason.received}, mas o host pediu ${reason.expected}`;
    case 'contract-version-mismatch':
      return `o remote implementa outra versão do contrato (host: ${reason.expected})`;
    case 'invalid-title':
      return 'o título do manifesto não é um texto exibível válido';
    case 'invalid-tabs':
      return `abas inválidas: ${reason.detail}`;
  }
}
