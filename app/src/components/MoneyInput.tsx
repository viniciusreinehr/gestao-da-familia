import { useLayoutEffect, useRef } from 'react';
import type { ComponentProps } from 'react';
import { maskMoney } from '../money';

type MoneyInputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'inputMode' | 'ref'> & {
  value: string;
  onValueChange: (value: string) => void;
};

function cursorPosition(raw: string, formatted: string, position: number): number {
  if (position === raw.length) return formatted.length;
  if (raw[position - 1] === ',') {
    const separator = formatted.indexOf(',');
    if (separator >= 0) return separator + 1;
  }
  const digits = raw.slice(0, position).replace(/\D/g, '').length;
  let found = 0;
  for (let index = 0; index < formatted.length; index++) {
    if (/\d/.test(formatted[index]) && ++found === digits) return index + 1;
  }
  return digits ? formatted.length : 0;
}

export function MoneyInput({ value, onValueChange, ...props }: MoneyInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const pendingCursor = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (pendingCursor.current !== null) {
      input.current?.setSelectionRange(pendingCursor.current, pendingCursor.current);
      pendingCursor.current = null;
    }
  }, [value]);

  return <input {...props} ref={input} type="text" inputMode="decimal" value={value} onChange={(event) => {
    const raw = event.currentTarget.value;
    const formatted = maskMoney(raw, value);
    const position = cursorPosition(raw, formatted, event.currentTarget.selectionStart ?? raw.length);
    pendingCursor.current = position;
    if (formatted === value) {
      queueMicrotask(() => {
        if (pendingCursor.current === position) {
          input.current?.setSelectionRange(position, position);
          pendingCursor.current = null;
        }
      });
    }
    onValueChange(formatted);
  }} />;
}
