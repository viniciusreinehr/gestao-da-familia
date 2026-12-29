import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ApiError, resetPassword, validateReset } from '../../api';
import { AuthLayout } from './AuthLayout';
import { Alert, Card, errorDetails, Field, Submit } from './Form';
import type { Errors } from './Form';

export function ResetPassword() {
  const location = useLocation();
  const token = new URLSearchParams(location.hash.slice(1)).get('token') ?? new URLSearchParams(location.search).get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [valid, setValid] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) { setValid(false); return; }
    let active = true;
    setValid(null); setValidationError('');
    validateReset(token).then(
      (value) => { if (active) setValid(value); },
      (reason: unknown) => { if (active) setValidationError(errorDetails(reason).message); },
    );
    return () => { active = false; };
  }, [token, attempt]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setErrors({});
    try { setMessage(await resetPassword(token, password, confirmation)); }
    catch (reason) {
      const details = errorDetails(reason);
      if (reason instanceof ApiError && reason.status === 400) { setValid(false); return; }
      setError(details.message); setErrors(details.errors);
    } finally { setBusy(false); }
  }

  return <AuthLayout title="Você pode recuperar o acesso à sua conta.">
    <Link className="mb-4 inline-flex min-h-12 items-center text-sm font-semibold text-brand underline" to="/login">Voltar ao login</Link>
    <Card title="Redefina sua senha" subtitle="Escolha uma nova senha para acessar sua conta." onSubmit={valid ? submit : undefined}>
      {message ? <div className="space-y-5"><Alert success>{message}</Alert><Link className="auth-button" to="/login">Ir para o login</Link></div>
        : valid === false ? <div className="space-y-5"><Alert>Este link expirou ou não é válido. Solicite uma nova recuperação.</Alert><Link className="auth-button" to="/esqueci-minha-senha">Solicitar novo link</Link></div>
        : validationError ? <div className="space-y-5"><Alert>{validationError}</Alert><button className="auth-button" type="button" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button></div>
        : valid === null ? <p role="status" className="text-sm text-muted">Verificando o link...</p>
        : <>
          {error && <Alert>{error}</Alert>}
          <Field id="password" label="Nova senha" type="password" autoComplete="new-password" hint="Use pelo menos 8 caracteres." value={password} onChange={setPassword} error={errors.password} />
          <Field id="confirmPassword" label="Confirme a nova senha" type="password" autoComplete="new-password" value={confirmation} onChange={setConfirmation} error={errors.confirmPassword} />
          <Submit busy={busy}>Salvar nova senha</Submit>
        </>}
    </Card>
  </AuthLayout>;
}
