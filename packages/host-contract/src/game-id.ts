/**
 * Lista fechada dos jogos da federação.
 *
 * Fechada de propósito: `id` vindo do `./manifest` de um remote é entrada não
 * confiável e acaba virando segmento de URL e caminho de asset. Validar contra
 * esta lista é o que impede um `id` arbitrário de chegar a um `[src]`.
 *
 * Adicionar um jogo é: entrar aqui, no `federation.manifest*.json`, no `MENU` e
 * numa rota com fallback. Só aqui não basta.
 */
export const GAME_IDS = ['valorant', 'cs2', 'lol', 'r6'] as const;

export type GameId = (typeof GAME_IDS)[number];

export function isGameId(value: unknown): value is GameId {
  return typeof value === 'string' && (GAME_IDS as readonly string[]).includes(value);
}
