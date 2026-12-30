export function cents(value: string): number | null {
  let text = value.trim().replace(/^R\$\s*/, '');
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{0,2})?$/.test(text)) text = text.replaceAll('.', '').replace(',', '.');
  else if (/^\d+(?:[.,]\d{0,2})?$/.test(text)) text = text.replace(',', '.');
  else return null;
  const [whole, fraction = ''] = text.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(result) && result > 0 && result <= 999999999 ? result : null;
}

export function amount(value: number): string {
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value / 100);
}

function digitAmount(digits: string): string {
  const significant = digits.replace(/^0+/, '').slice(0, 9);
  return amount(Number(significant));
}

function isSubsequence(shorter: string, longer: string): boolean {
  let position = 0;
  for (const character of longer) if (character === shorter[position]) position++;
  return position === shorter.length;
}

export function maskMoney(value: string, previous = ''): string {
  const text = value.trim().replace(/^R\$\s*/, '').replace(/\s/g, '');
  if (text.startsWith('-')) return `-${maskMoney(text.slice(1), previous.startsWith('-') ? previous.slice(1) : '')}`;
  const digits = text.replace(/\D/g, '');
  if (!digits) return '';

  const formattedPrevious = /^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(previous);
  if (formattedPrevious && text.length < previous.length && isSubsequence(text, previous)) {
    return /[1-9]/.test(digits) ? digitAmount(digits) : '';
  }
  if (formattedPrevious && (text === `${previous},` || text === `${previous}.`)) return previous;
  if (formattedPrevious && text.length > previous.length && isSubsequence(previous, text)) {
    const fraction = text.split(',')[1];
    if (fraction && fraction.length > 2) return digitAmount(digits);
  }

  const grouped = /^\d{1,3}(?:\.\d{3})+$/.test(text);
  if (grouped) return amount(Number(digits.slice(0, 7)) * 100);
  const comma = text.lastIndexOf(',');
  const dot = text.lastIndexOf('.');
  const separator = comma >= 0 ? comma : dot;
  if (separator >= 0) {
    const whole = (text.slice(0, separator).replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0').slice(0, 7);
    const fraction = text.slice(separator + 1).replace(/\D/g, '').slice(0, 2);
    const formattedWhole = new Intl.NumberFormat('pt-BR').format(Number(whole));
    return `${formattedWhole},${fraction ? fraction.padEnd(2, '0') : ''}`;
  }
  return digitAmount(digits);
}
