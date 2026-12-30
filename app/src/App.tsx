import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { Shell } from './components/Shell';
import { ComingSoon } from './pages/ComingSoon';
import { Accounts } from './pages/Accounts';
import { Dashboard } from './pages/Dashboard';
import { Transactions } from './pages/Transactions';
import { Statement } from './pages/Statement';
import { ForgotPassword } from './pages/auth/ForgotPassword';
import { Login } from './pages/auth/Login';
import { Policy } from './pages/auth/Policy';
import { Register } from './pages/auth/Register';
import { ResetPassword } from './pages/auth/ResetPassword';

function Private({ children }: { children: ReactNode }) {
  const { user, loading, error, retry } = useAuth();
  const location = useLocation();

  if (loading) return <main className="p-8"><p role="status">Verificando sua sessão...</p></main>;
  if (error) return <main className="p-8"><p role="alert">{error}</p><button className="auth-button mt-4 max-w-48" type="button" onClick={retry}>Tentar novamente</button></main>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function Public({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to="/dashboard" replace />;
  return children;
}

function TransactionRoute() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const raw = params.get('editar');
  const id = raw && /^\d+$/.test(raw) ? Number(raw) : undefined;
  return <Transactions editingId={id} onCancelEdit={() => navigate('/extrato')} onSaved={() => navigate('/extrato')} />;
}

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Private><Shell><Dashboard /></Shell></Private>} />
        <Route path="/lancamentos" element={<Private><Shell><TransactionRoute /></Shell></Private>} />
        <Route path="/extrato" element={<Private><Shell><Statement /></Shell></Private>} />
        <Route path="/contas" element={<Private><Shell><Accounts /></Shell></Private>} />
        <Route path="/evolucao" element={<Private><Shell><ComingSoon title="Evolução Mensal" /></Shell></Private>} />
        <Route path="/login" element={<Public><Login /></Public>} />
        <Route path="/cadastro" element={<Public><Register /></Public>} />
        <Route path="/esqueci-minha-senha" element={<Public><ForgotPassword /></Public>} />
        <Route path="/recuperar-senha" element={<ResetPassword />} />
        <Route path="/termos-de-uso" element={<Policy />} />
        <Route path="/politica-de-privacidade" element={<Policy privacy />} />
        <Route path="*" element={<main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-2xl font-bold">Página não encontrada</h1></main>} />
      </Routes>
    </AuthProvider>
  );
}
