import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Shell } from './Shell';

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, name: 'Pessoa da família' }, signOut: vi.fn() }),
}));

describe('Shell', () => {
  it('mantém o menu móvel fora da área de rolagem e com todos os destinos', () => {
    render(<MemoryRouter initialEntries={['/lancamentos']}><Shell><p>Conteúdo</p></Shell></MemoryRouter>);

    const main = screen.getByRole('main');
    const navigation = screen.getByRole('navigation', { name: 'Menu móvel' });
    expect(main).toHaveClass('overflow-y-auto', 'min-h-0', 'w-full');
    expect(navigation.parentElement).toBe(main.parentElement?.parentElement);
    expect(navigation).not.toHaveClass('fixed');
    expect(navigation).toHaveClass('shadow-[0_-4px_12px_rgba(30,36,43,0.08)]', 'lg:hidden');
    expect(navigation.parentElement).toHaveClass('grid-rows-[minmax(0,1fr)_auto]', 'h-screen', 'supports-[height:100dvh]:h-dvh');
    expect(within(navigation).getAllByRole('link')).toHaveLength(5);
    expect(within(navigation).getByRole('link', { name: 'Lançar' })).toHaveAttribute('aria-current', 'page');
  });
});
