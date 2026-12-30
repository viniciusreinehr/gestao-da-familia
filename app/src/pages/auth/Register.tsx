import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { register } from '../../api';
import { AuthLayout } from './AuthLayout';
import { Alert, Card, errorDetails, Field, Submit } from './Form';
import type { Errors } from './Form';

export function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setErrors({});
    try { setMessage(await register(name, email, password, confirmation, accepted)); }
    catch (reason) {
      const details = errorDetails(reason);
      setError(details.message); setErrors(details.errors);
    } finally { setBusy(false); }
  }

  return <AuthLayout title="Um passo de cada vez, vocês cuidam das contas da casa." showTrust>
    <Card title="Crie sua conta" subtitle="Comece a organizar as contas da família, gratuitamente." onSubmit={message ? undefined : submit}>
      {message ? <div className="space-y-5"><Alert success>{message}</Alert><Link className="auth-button" to="/login">Ir para o login</Link></div> : <>
        {error && <Alert>{error}</Alert>}
        <Field id="name" label="Nome" autoComplete="name" value={name} onChange={setName} error={errors.name} />
        <Field id="email" label="E-mail" type="email" autoComplete="email" placeholder="voce@exemplo.com" value={email} onChange={setEmail} error={errors.email} />
        <Field id="password" label="Senha" type="password" autoComplete="new-password" hint="Use pelo menos 8 caracteres." value={password} onChange={setPassword} error={errors.password} />
        <Field id="confirmPassword" label="Confirme sua senha" type="password" autoComplete="new-password" value={confirmation} onChange={setConfirmation} error={errors.confirmPassword} />
        <div>
          <label className="flex min-h-12 cursor-pointer items-start gap-3 text-sm text-muted">
            <input className="mt-1 size-5 shrink-0 accent-brand" type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} aria-invalid={errors.acceptTerms ? true : undefined} aria-describedby={errors.acceptTerms ? 'terms-error' : undefined} />
            <span>Li e aceito os <Link className="font-semibold text-brand underline" to="/termos-de-uso" target="_blank" rel="noreferrer">Termos de uso</Link> e a <Link className="font-semibold text-brand underline" to="/politica-de-privacidade" target="_blank" rel="noreferrer">Política de privacidade</Link>.</span>
          </label>
          {errors.acceptTerms && <p id="terms-error" className="mt-1 text-sm text-[#a33232]">{errors.acceptTerms}</p>}
        </div>
        <Submit busy={busy}>Criar minha conta</Submit>
        <p className="text-center text-sm text-muted">Já tem uma conta? <Link className="font-semibold text-brand underline" to="/login">Entrar.</Link></p>
      </>}
    </Card>
  </AuthLayout>;
}
