<?php

declare(strict_types=1);

namespace FamilyFinance\Transactions;

use FamilyFinance\Http\ApiException;
use FamilyFinance\Security\Crypto;

final readonly class TransactionService
{
    public const array CATEGORIES = [
        ['id' => 'food', 'label' => 'Alimentação'],
        ['id' => 'housing', 'label' => 'Moradia'],
        ['id' => 'utilities', 'label' => 'Contas básicas'],
        ['id' => 'transport', 'label' => 'Transporte'],
        ['id' => 'health', 'label' => 'Saúde'],
        ['id' => 'education', 'label' => 'Educação'],
        ['id' => 'leisure', 'label' => 'Lazer'],
        ['id' => 'income', 'label' => 'Renda'],
        ['id' => 'other', 'label' => 'Outros'],
    ];

    public function __construct(private TransactionRepository $repository, private Crypto $crypto)
    {
    }

    public function list(int $userId): array
    {
        $transactions = [];

        foreach ($this->repository->all($userId) as $row) {
            $transactions[] = $this->decode($row);
        }

        return ['transactions' => $transactions, 'categories' => $this->categories($userId), 'accounts' => $this->options($userId, 'account')];
    }

    public function create(int $userId, array $data): array
    {
        $values = $this->validate($userId, $data);
        $id = $this->repository->create($userId, $this->encode($values, $userId));

        return ['id' => $id] + $values;
    }

    public function update(int $userId, int $id, array $data): array
    {
        $values = $this->validate($userId, $data);

        if (!$this->repository->update($userId, $id, $this->encode($values, $userId))) {
            throw new ApiException(404, 'Lançamento não encontrado.');
        }

        return ['id' => $id] + $values;
    }

    public function delete(int $userId, int $id): void
    {
        if (!$this->repository->delete($userId, $id)) {
            throw new ApiException(404, 'Lançamento não encontrado.');
        }
    }

    public function restore(int $userId, int $id): array
    {
        if (!$this->repository->restore($userId, $id)) {
            throw new ApiException(404, 'Lançamento não encontrado.');
        }

        $row = $this->repository->find($userId, $id);

        if ($row === null) {
            throw new ApiException(404, 'Lançamento não encontrado.');
        }

        return $this->decode($row);
    }

    public function createOption(int $userId, string $kind, array $data): array
    {
        if (!in_array($kind, ['category', 'account'], true)) throw new ApiException(404, 'Opção não encontrada.');
        $label = $this->optionLabel($data);
        $normalized = $this->normalize($label);
        if ($kind === 'category') {
            foreach (self::CATEGORIES as $category) {
                if ($this->normalize($category['label']) === $normalized) return $category;
            }
        }

        $lookup = $this->crypto->lookup($normalized, 'transaction-options:' . $userId . ':' . $kind);
        $existing = $this->repository->optionByName($userId, $kind, $lookup);
        if ($existing !== null) return $this->option($userId, $kind, $existing);

        $id = ($kind === 'category' ? 'cat_' : 'acc_') . bin2hex(random_bytes(12));
        $payload = $this->crypto->encrypt($label, 'transaction-options:' . $userId . ':' . $kind . ':' . $id);

        try {
            $this->repository->createOption($userId, $kind, $id, $lookup, $payload);
        } catch (DuplicateOption) {
            $existing = $this->repository->optionByName($userId, $kind, $lookup);
            if ($existing === null) throw new \RuntimeException('Não foi possível salvar a opção.');
            return $this->option($userId, $kind, $existing);
        }

        return ['id' => $id, 'label' => $label];
    }

    public function accounts(int $userId): array
    {
        $accounts = [];
        foreach ($this->repository->options($userId, 'account') as $row) {
            $accounts[] = $this->account($userId, $row);
        }

        return ['accounts' => $accounts, 'categories' => $this->categories($userId)];
    }

    public function createAccount(int $userId, array $data): array
    {
        $label = $this->optionLabel($data);
        $details = $this->accountDetails($userId, $data);
        $lookup = $this->crypto->lookup($this->normalize($label), 'transaction-options:' . $userId . ':account');
        if ($this->repository->optionByName($userId, 'account', $lookup) !== null) throw new ApiException(422, 'Confira os dados da conta.', ['label' => 'Já existe uma conta com este nome.']);
        $id = 'acc_' . bin2hex(random_bytes(12));
        $payload = $this->crypto->encrypt($label, 'transaction-options:' . $userId . ':account:' . $id);
        $encryptedDetails = $this->encryptDetails($userId, $id, $details);

        try {
            $this->repository->createOption($userId, 'account', $id, $lookup, $payload, $encryptedDetails);
        } catch (DuplicateOption) {
            throw new ApiException(422, 'Confira os dados da conta.', ['label' => 'Já existe uma conta com este nome.']);
        }

        return $this->account($userId, ['id' => $id, 'encrypted_label' => $payload, 'encrypted_details' => $encryptedDetails]);
    }

    public function updateAccount(int $userId, string $id, array $data): array
    {
        $row = $this->repository->optionById($userId, 'account', $id);
        if ($row === null) throw new ApiException(404, 'Conta não encontrada.');
        $label = $this->optionLabel($data);
        $previous = $this->account($userId, $row);
        $stored = $this->storedDetails($userId, $row);
        if (($data['paid'] ?? false) === false && $previous['paid'] && $previous['paidAt'] !== null && !isset($stored['payments'][substr($previous['paidAt'], 0, 7)])) unset($previous['payments'][substr($previous['paidAt'], 0, 7)]);
        $details = $this->accountDetails($userId, $data, $previous);
        $lookup = $this->crypto->lookup($this->normalize($label), 'transaction-options:' . $userId . ':account');
        $existing = $this->repository->optionByName($userId, 'account', $lookup);
        if ($existing !== null && $existing['id'] !== $id) throw new ApiException(422, 'Confira os dados da conta.', ['label' => 'Já existe uma conta com este nome.']);
        $payload = $this->crypto->encrypt($label, 'transaction-options:' . $userId . ':account:' . $id);
        $encryptedDetails = $this->encryptDetails($userId, $id, $details);

        try {
            if (!$this->repository->updateOption($userId, 'account', $id, $lookup, $payload, $encryptedDetails)) throw new ApiException(404, 'Conta não encontrada.');
        } catch (DuplicateOption) {
            throw new ApiException(422, 'Confira os dados da conta.', ['label' => 'Já existe uma conta com este nome.']);
        }

        return $this->account($userId, ['id' => $id, 'encrypted_label' => $payload, 'encrypted_details' => $encryptedDetails]);
    }

    public function deleteAccount(int $userId, string $id): void
    {
        if (!$this->repository->deleteOption($userId, 'account', $id)) throw new ApiException(404, 'Conta não encontrada.');
    }

    public function saveAccountPayment(int $userId, string $id, string $period, array $data): array
    {
        $row = $this->repository->optionById($userId, 'account', $id);
        if ($row === null) throw new ApiException(404, 'Conta não encontrada.');
        $this->validPeriod($period);
        $amount = $data['amountCents'] ?? null;
        $paidAt = $data['paidAt'] ?? null;
        $errors = [];
        if (!is_int($amount) || $amount < 1 || $amount > 999999999) $errors['amountCents'] = 'Informe um valor entre R$ 0,01 e R$ 9.999.999,99.';
        if ($paidAt !== null && !$this->validDate($paidAt)) $errors['paidAt'] = 'Informe uma data de pagamento válida.';
        if ($errors !== []) throw new ApiException(422, 'Confira os dados do pagamento.', $errors);
        $account = $this->account($userId, $row);
        $details = $this->storedDetails($userId, $row);
        $details['payments'] = $account['payments'];
        $details['payments'][$period] = ['amountCents' => $amount, 'paidAt' => $paidAt ?? $this->today()];
        $details['paid'] = true;
        $details['paidAt'] = $details['payments'][$period]['paidAt'];
        $this->storeAccountDetails($userId, $id, $row, $details);

        return $this->account($userId, $this->repository->optionById($userId, 'account', $id));
    }

    public function deleteAccountPayment(int $userId, string $id, string $period): array
    {
        $row = $this->repository->optionById($userId, 'account', $id);
        if ($row === null) throw new ApiException(404, 'Conta não encontrada.');
        $this->validPeriod($period);
        $account = $this->account($userId, $row);
        if (!isset($account['payments'][$period])) throw new ApiException(404, 'Pagamento não encontrado.');
        $details = $this->storedDetails($userId, $row);
        $details['payments'] = $account['payments'];
        unset($details['payments'][$period]);
        if (($details['paid'] ?? false) && ($details['paidAt'] ?? $details['dueDate'] ?? null) !== null && substr($details['paidAt'] ?? $details['dueDate'], 0, 7) === $period) {
            $details['paid'] = false;
            $details['paidAt'] = null;
        }
        $this->storeAccountDetails($userId, $id, $row, $details);

        return $this->account($userId, $this->repository->optionById($userId, 'account', $id));
    }

    private function validPeriod(string $period): void
    {
        if (!preg_match('/\A(\d{4})-(\d{2})\z/', $period, $parts) || !checkdate((int) $parts[2], 1, (int) $parts[1])) throw new ApiException(422, 'Selecione um mês válido.', ['period' => 'Mês inválido.']);
    }

    private function validDate(mixed $value): bool
    {
        return is_string($value) && preg_match('/\A(\d{4})-(\d{2})-(\d{2})\z/', $value, $parts) === 1 && checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1]);
    }

    private function today(): string
    {
        return (new \DateTimeImmutable('now', new \DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
    }

    private function storeAccountDetails(int $userId, string $id, array $row, array $details): void
    {
        $lookup = $this->crypto->lookup($this->normalize($this->option($userId, 'account', $row)['label']), 'transaction-options:' . $userId . ':account');
        if (!$this->repository->updateOption($userId, 'account', $id, $lookup, $row['encrypted_label'], $this->encryptDetails($userId, $id, $details))) throw new ApiException(404, 'Conta não encontrada.');
    }

    private function optionLabel(array $data): string
    {
        $label = $this->text($data['label'] ?? null);
        if (preg_match('/\A[^\x00-\x1F\x7F]{1,80}\z/u', $label) !== 1) throw new ApiException(422, 'Confira o nome informado.', ['label' => 'Informe um nome de até 80 caracteres.']);

        return $label;
    }

    private function accountDetails(int $userId, array $data, ?array $previous = null): array
    {
        $errors = [];
        $amount = $data['amountCents'] ?? null;
        $date = $data['dueDate'] ?? null;
        $category = $data['category'] ?? null;
        $paid = $data['paid'] ?? false;
        $paidAt = $data['paidAt'] ?? null;
        $recurring = $data['recurring'] ?? ($previous['recurring'] ?? true);

        if ($amount !== null && (!is_int($amount) || $amount < 1 || $amount > 999999999)) $errors['amountCents'] = 'Informe um valor entre R$ 0,01 e R$ 9.999.999,99.';
        if ($date !== null && !$this->validDate($date)) $errors['dueDate'] = 'Informe uma data válida.';
        if ($category !== null && (!is_string($category) || !in_array($category, array_column($this->categories($userId), 'id'), true))) $errors['category'] = 'Selecione uma categoria válida.';
        if (!is_bool($paid)) $errors['paid'] = 'Informe se a conta foi paga.';
        if (!is_bool($recurring)) $errors['recurring'] = 'Informe se a conta se repete todo mês.';
        if ($paidAt !== null && !$this->validDate($paidAt)) $errors['paidAt'] = 'Informe uma data de pagamento válida.';
        if ($errors !== []) throw new ApiException(422, 'Confira os dados da conta.', $errors);

        return ['amountCents' => $amount, 'dueDate' => $date, 'category' => $category, 'paid' => $paid, 'paidAt' => $paid ? ($paidAt ?? ($previous !== null && $previous['paid'] ? $previous['paidAt'] : null) ?? $this->today()) : null, 'recurring' => $recurring, 'payments' => $previous['payments'] ?? []];
    }

    private function encryptDetails(int $userId, string $id, array $details): string
    {
        return $this->crypto->encrypt(json_encode($details, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE), 'transaction-options:' . $userId . ':account-details:' . $id);
    }

    private function account(int $userId, array $row): array
    {
        $option = $this->option($userId, 'account', $row);
        $details = $this->storedDetails($userId, $row);
        $details += ['amountCents' => null, 'dueDate' => null, 'category' => null, 'paid' => false, 'paidAt' => null, 'recurring' => ($details['dueDate'] ?? null) !== null, 'payments' => []];
        if ($details['paid'] && $details['paidAt'] === null) $details['paidAt'] = $details['dueDate'] ?? (isset($row['created_at']) ? substr($row['created_at'], 0, 10) : null);
        if ($details['paid'] && $details['paidAt'] !== null) $details['payments'][substr($details['paidAt'], 0, 7)] ??= ['amountCents' => $details['amountCents'], 'paidAt' => $details['paidAt']];
        $today = $this->today();
        $status = $details['paid'] ? 'paid' : ($details['dueDate'] === null ? 'pending' : ($details['dueDate'] < $today ? 'overdue' : ($details['dueDate'] === $today ? 'due_today' : 'due_soon')));

        return $option + $details + ['status' => $status];
    }

    private function storedDetails(int $userId, array $row): array
    {
        return empty($row['encrypted_details']) ? [] : json_decode($this->crypto->decrypt($row['encrypted_details'], 'transaction-options:' . $userId . ':account-details:' . $row['id']), true, flags: JSON_THROW_ON_ERROR);
    }

    private function categories(int $userId): array
    {
        return array_merge(self::CATEGORIES, $this->options($userId, 'category'));
    }

    private function options(int $userId, string $kind): array
    {
        $options = [];
        foreach ($this->repository->options($userId, $kind) as $row) $options[] = $this->option($userId, $kind, $row);

        return $options;
    }

    private function option(int $userId, string $kind, array $row): array
    {
        return ['id' => $row['id'], 'label' => $this->crypto->decrypt($row['encrypted_label'], 'transaction-options:' . $userId . ':' . $kind . ':' . $row['id'])];
    }

    private function normalize(string $name): string
    {
        return mb_strtolower(preg_replace('/\s+/u', ' ', $name));
    }

    private function validate(int $userId, array $data): array
    {
        $errors = [];
        $kind = $data['kind'] ?? null;
        $amount = $data['amountCents'] ?? null;
        $description = $this->text($data['description'] ?? null);
        $category = $data['category'] ?? null;
        $date = $data['date'] ?? null;
        $account = $this->text($data['account'] ?? null);
        $accountId = $data['accountId'] ?? null;

        if (!in_array($kind, ['income', 'expense'], true)) $errors['kind'] = 'Selecione o que entrou ou saiu.';
        if (!is_int($amount) || $amount < 1 || $amount > 999999999) $errors['amountCents'] = 'Informe um valor entre R$ 0,01 e R$ 9.999.999,99.';
        if (preg_match('/\A[^\x00-\x1F\x7F]{1,120}\z/u', $description) !== 1) $errors['description'] = 'Informe uma descrição de até 120 caracteres.';
        if (!is_string($category) || !in_array($category, array_column($this->categories($userId), 'id'), true)) $errors['category'] = 'Selecione uma categoria.';
        if (!is_string($date) || !preg_match('/\A(\d{4})-(\d{2})-(\d{2})\z/', $date, $parts) || !checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])) $errors['date'] = 'Informe uma data válida.';
        if ((isset($data['account']) && $data['account'] !== null && !is_string($data['account'])) || preg_match('/\A[^\x00-\x1F\x7F]{0,80}\z/u', $account) !== 1) $errors['account'] = 'Use até 80 caracteres para a conta.';
        if ($accountId !== null) {
            $option = is_string($accountId) ? array_values(array_filter($this->options($userId, 'account'), static fn (array $entry): bool => $entry['id'] === $accountId)) : [];
            if ($option === []) $errors['accountId'] = 'Selecione uma conta válida.';
            else $account = $option[0]['label'];
        }

        if ($errors !== []) throw new ApiException(422, 'Confira os dados do lançamento.', $errors);

        return ['kind' => $kind, 'amountCents' => $amount, 'description' => $description, 'category' => $category, 'date' => $date, 'account' => $account === '' ? null : $account, 'accountId' => $accountId];
    }

    private function text(mixed $value): string
    {
        return is_string($value) ? trim($value) : '';
    }

    private function encode(array $values, int $userId): string
    {
        return $this->crypto->encrypt(json_encode($values, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE), 'transactions:user:' . $userId);
    }

    private function decode(array $row): array
    {
        $values = json_decode($this->crypto->decrypt($row['encrypted_payload'], 'transactions:user:' . $row['user_id']), true, flags: JSON_THROW_ON_ERROR);

        return ['id' => (int) $row['id']] + $values + ['accountId' => null];
    }
}
