import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { ApiError, currentUser, forgotPassword, getDashboard, login, logout, register, resetPassword, validateReset } from '../api';
import { dashboardData } from '../test-data';

vi.mock('../api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api')>(),
  currentUser: vi.fn(),
  getDashboard: vi.fn(),
  forgotPassword: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
  resetPassword: vi.fn(),
  validateReset: vi.fn(),
}));

function page(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(currentUser).mockResolvedValue(null);
  vi.mocked(getDashboard).mockResolvedValue(dashboardData);
});

describe('Autenticação', () => {
  it('redireciona o dashboard para login e permite entrar', async () => {
    vi.mocked(login).mockResolvedValue({ id: 1, name: 'Maria' });
    page('/dashboard');
    expect(await screen.findByRole('heading', { name: 'Entre na sua conta' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'maria@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha', { exact: true }), { target: { value: 'senha-segura' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(screen.getByLabelText('Senha', { exact: true })).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('heading', { name: 'Resumo Familiar' })).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith('maria@example.com', 'senha-segura');
  });

  it('exibe erros de cadastro junto aos campos e confirma o cadastro', async () => {
    vi.mocked(register).mockRejectedValueOnce(new ApiError('Confira os dados.', 422, { confirmPassword: 'As senhas não coincidem.' }))
      .mockResolvedValueOnce('Sua conta foi criada.');
    page('/cadastro');
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Maria' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'maria@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha', { exact: true }), { target: { value: 'senha-segura' } });
    fireEvent.change(screen.getByLabelText('Confirme sua senha', { exact: true }), { target: { value: 'outra-senha' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Criar minha conta' }));
    expect(await screen.findByText('As senhas não coincidem.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Criar minha conta' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Sua conta foi criada.');
    expect(screen.getByRole('link', { name: 'Ir para o login' })).toBeInTheDocument();
  });

  it('exibe confirmação genérica de recuperação', async () => {
    vi.mocked(forgotPassword).mockResolvedValue('Se houver uma conta com este e-mail, enviaremos as instruções.');
    page('/esqueci-minha-senha');
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'maria@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar instruções' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Se houver uma conta com este e-mail');
    expect(forgotPassword).toHaveBeenCalledWith('maria@example.com');
  });

  it('valida o token do fragmento e permite redefinir a senha', async () => {
    vi.mocked(validateReset).mockResolvedValue(true);
    vi.mocked(resetPassword).mockResolvedValue('Senha alterada com sucesso.');
    page('/recuperar-senha#token=abc123');
    expect(await screen.findByLabelText('Nova senha', { exact: true })).toBeInTheDocument();
    expect(validateReset).toHaveBeenCalledWith('abc123');
    fireEvent.change(screen.getByLabelText('Nova senha', { exact: true }), { target: { value: 'nova-senha' } });
    fireEvent.change(screen.getByLabelText('Confirme a nova senha', { exact: true }), { target: { value: 'nova-senha' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Senha alterada com sucesso.');
  });

  it('mostra link inválido e permite solicitar outro', async () => {
    vi.mocked(validateReset).mockResolvedValue(false);
    page('/recuperar-senha#token=invalid');
    expect(await screen.findByRole('alert')).toHaveTextContent('Este link expirou ou não é válido.');
    expect(screen.getByRole('link', { name: 'Solicitar novo link' })).toHaveAttribute('href', '/esqueci-minha-senha');
  });

  it('exibe o usuário no topbar, o menu e permite sair', async () => {
    vi.mocked(currentUser).mockResolvedValue({ id: 1, name: 'Maria Silva' });
    vi.mocked(logout).mockResolvedValue(undefined);
    page('/dashboard');
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: 'Menu principal' });
    expect(within(menu).getByRole('link', { name: 'Resumo' })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByRole('link', { name: 'Lançar' })).toHaveAttribute('href', '/lancamentos');
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(await screen.findByRole('heading', { name: 'Entre na sua conta' })).toBeInTheDocument();
    expect(logout).toHaveBeenCalledOnce();
  });
});
