import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { login } from '../../api';
import { useAuth } from '../../auth/AuthContext';
import { AuthLayout } from './AuthLayout';
import { Alert, Card, errorDetails, Field, Submit } from './Form';
import type { Errors } from './Form';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setErrors({});
    try {
      setUser(await login(email, password));
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from === '/dashboard' ? from : '/dashboard', { replace: true });
    } catch (reason) {
      const details = errorDetails(reason);
      setError(details.message); setErrors(details.errors);
    } finally { setBusy(false); }
  }

  return <AuthLayout title="Organize as contas da casa, no seu ritmo." showTrust>
    <Card title="Entre na sua conta" subtitle="Bem-vindo de volta ao Rumo da Casa." onSubmit={submit}>
      {error && <Alert>{error}</Alert>}
      <Field id="email" label="E-mail" type="email" autoComplete="email" placeholder="voce@exemplo.com" value={email} onChange={setEmail} error={errors.email} />
      <div>
        <Field id="password" label="Senha" type="password" autoComplete="current-password" value={password} onChange={setPassword} error={errors.password} />
        <div className="mt-2 text-right"><Link className="inline-flex min-h-12 items-center text-sm font-semibold text-brand underline" to="/esqueci-minha-senha">Esqueci minha senha</Link></div>
      </div>
      <Submit busy={busy}>Entrar</Submit>
      <p className="text-center text-sm text-muted">Ainda não tem uma conta? <Link className="font-semibold text-brand underline" to="/cadastro">Cadastre-se gratuitamente.</Link></p>
    </Card>
  </AuthLayout>;
}
