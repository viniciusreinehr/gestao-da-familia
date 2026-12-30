import { describe, expect, it } from 'vitest';
import { amount, cents, maskMoney } from './money';

describe('valores monetários', () => {
  it('formata dígitos como centavos e mantém separadores brasileiros ao colar', () => {
    expect(maskMoney('1')).toBe('0,01');
    expect(maskMoney('12')).toBe('0,12');
    expect(maskMoney('123')).toBe('1,23');
    expect(maskMoney('123456')).toBe('1.234,56');
    expect(maskMoney('R$ 1.234,56')).toBe('1.234,56');
    expect(maskMoney('1234,5')).toBe('1.234,50');
    expect(maskMoney('1234.50')).toBe('1.234,50');
    expect(maskMoney('1.234')).toBe('1.234,00');
    expect(maskMoney('000001')).toBe('0,01');
    expect(maskMoney('1234567890')).toBe('1.234.567,89');
    expect(maskMoney('9999999,99')).toBe('9.999.999,99');
  });

  it('permite apagar dígitos sem deslocar os centavos para a direita', () => {
    expect(maskMoney('1.234,5', '1.234,56')).toBe('123,45');
    expect(maskMoney('123,4', '123,45')).toBe('12,34');
    expect(maskMoney('0,0', '0,01')).toBe('');
    expect(maskMoney('')).toBe('');
    expect(maskMoney('1.234,567', '1.234,56')).toBe('12.345,67');
    expect(maskMoney('1.234,56,', '1.234,56')).toBe('1.234,56');
  });

  it('mantém valores inválidos e aceita a vírgula durante a edição', () => {
    expect(maskMoney('120,')).toBe('120,');
    expect(cents('120,')).toBe(12000);
    expect(maskMoney('-100')).toBe('-1,00');
    expect(cents('-1,00')).toBeNull();
    expect(cents('0,00')).toBeNull();
    expect(cents('')).toBeNull();
    expect(cents('1.234,56')).toBe(123456);
    expect(amount(123456)).toBe('1.234,56');
    expect(cents('10.000.000,00')).toBeNull();
  });
});
