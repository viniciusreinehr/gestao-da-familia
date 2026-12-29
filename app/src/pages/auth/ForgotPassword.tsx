import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../../api';
import { AuthLayout } from './AuthLayout';
import { Alert, Card, errorDetails, Field, Submit } from './Form';
import type { Errors } from './Form';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setErrors({});
    try { setMessage(await forgotPassword(email)); }
    catch (reason) {
      const details = errorDetails(reason);
      setError(details.message); setErrors(details.errors);
    } finally { setBusy(false); }
  }

  return <AuthLayout title="Você pode recuperar o acesso à sua conta.">
    <Link className="mb-4 inline-flex min-h-12 items-center text-sm font-semibold text-brand underline" to="/login">Voltar ao login</Link>
    <Card title="Esqueci minha senha" subtitle="Informe seu e-mail para receber as instruções de recuperação." onSubmit={submit}>
      {error && <Alert>{error}</Alert>}
      <Field id="email" label="E-mail" type="email" autoComplete="email" placeholder="voce@exemplo.com" value={email} onChange={setEmail} error={errors.email} />
      <Submit busy={busy}>Enviar instruções</Submit>
      {message && <Alert success>{message} Verifique também a caixa de spam.</Alert>}
    </Card>
  </AuthLayout>;
}
