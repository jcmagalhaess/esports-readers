/**
 * Hora de parede de um fuso, como `Date`.
 *
 * Devolve um `Date` cujo horário **local** é o do fuso pedido, porque é assim
 * que o `date` pipe vai formatá-lo. Deslocar o Date é o que faz `HH:mm` exibir
 * a hora do fuso escolhido em vez da hora do navegador.
 *
 * Extraído de `TimezoneSelectService` para que o relógio do host não dependa do
 * serviço que fala HTTP — e para que os dois não tenham cada um a sua cópia
 * desta conversão.
 */
export function zonedTime(zone: string, instant: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);

  const at = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return new Date(
    at('year'),
    at('month') - 1,
    at('day'),
    at('hour'),
    at('minute'),
    at('second')
  );
}

/** `true` se o runtime reconhece o fuso. Entrada de fuso vem de UI e de URL. */
export function isValidTimezone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
