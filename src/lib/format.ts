const brlCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const spDateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const spTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Formata um valor inteiro em centavos (ex.: 16000) como moeda BRL (ex.: "R$ 160,00").
 * Uso exclusivo para conferência visual do valor anual de referência (AD-4).
 */
export function formatPriceRefBrl(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0) {
    throw new RangeError('Valor de referência em centavos deve ser inteiro não negativo.');
  }
  return brlCurrencyFormatter.format(cents / 100).replace(/\u00A0/g, ' ');
}

export function formatDateTimeSp(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  return spDateTimeFormatter.format(date).replace(',', '');
}

export function formatTimeSp(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  return spTimeFormatter.format(date);
}
