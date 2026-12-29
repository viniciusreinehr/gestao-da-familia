<?php

declare(strict_types=1);

namespace FamilyFinance\Auth;

use FamilyFinance\Config;
use FamilyFinance\Http\ApiException;
use Symfony\Component\Mailer\Mailer;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use Symfony\Component\Mailer\Transport;
use Symfony\Component\Mailer\Transport\Smtp\SmtpTransport;
use Symfony\Component\Mime\Email;

final readonly class SmtpMailDelivery implements MailDelivery
{
    public function __construct(private Config $config)
    {
    }

    public function isConfigured(): bool
    {
        return $this->config->mailerDsn !== null;
    }

    public function check(): void
    {
        $dsn = $this->config->mailerDsn;
        if ($dsn === null) return;

        try {
            $transport = Transport::fromDsn($dsn);
            if ($transport instanceof SmtpTransport) {
                $transport->start();
                $transport->stop();
            }
        } catch (TransportExceptionInterface) {
            throw new ApiException(503, 'Não foi possível conectar ao serviço de e-mail. Tente novamente mais tarde.');
        }
    }

    public function sendReset(string $email, string $link): void
    {
        $dsn = $this->config->mailerDsn;

        if ($dsn === null) {
            throw new \RuntimeException('MAILER_DSN não configurado.');
        }

        $message = (new Email())
            ->from($this->config->mailFrom)
            ->to($email)
            ->subject('Recupere sua senha — Gestão da Família')
            ->text("Você solicitou a recuperação da sua senha na Gestão da Família.\n\nAbra este link para escolher uma nova senha: {$link}\n\nO link expira em 30 minutos e só pode ser usado uma vez. Se você não solicitou esta recuperação, ignore este e-mail.");

        try {
            (new Mailer(Transport::fromDsn($dsn)))->send($message);
        } catch (TransportExceptionInterface) {
            throw new ApiException(503, 'Não foi possível enviar o e-mail. Tente novamente mais tarde.');
        }
    }
}
