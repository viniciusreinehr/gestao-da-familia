import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Card } from './Form';

export function Policy({ privacy = false }: { privacy?: boolean }) {
  return <AuthLayout title="Você controla o que registra aqui.">
    <Card title={privacy ? 'Política de privacidade' : 'Termos de uso'} subtitle="Informações iniciais sobre o funcionamento do sistema.">
      <div className="space-y-4 text-sm leading-6 text-muted">
        {privacy ? <>
          <p>O cadastro utiliza seu nome e e-mail. Seu e-mail é usado para acesso e recuperação da senha; o sistema não solicita dados bancários.</p>
          <p>O nome e o e-mail são criptografados no banco. A senha é armazenada como hash e não pode ser recuperada em texto puro.</p>
          <p>Os lançamentos são feitos por você. Não conectamos sua conta bancária nem usamos open finance.</p>
        </> : <>
          <p>O sistema é gratuito e permite organizar manualmente as contas da família. Não oferece serviços bancários ou integrações obrigatórias.</p>
          <p>Ao criar uma conta, use informações corretas, mantenha sua senha em segurança e não compartilhe suas credenciais.</p>
          <p>Esta é uma versão inicial; revise as informações antes de usar o sistema para decisões importantes.</p>
        </>}
        <Link className="inline-flex min-h-12 items-center font-semibold text-brand underline" to="/cadastro">Voltar ao cadastro</Link>
      </div>
    </Card>
  </AuthLayout>;
}
