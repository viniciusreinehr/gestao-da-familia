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

        return ['transactions' => $transactions, 'categories' => self::CATEGORIES];
    }

    public function create(int $userId, array $data): array
    {
        $values = $this->validate($data);
        $id = $this->repository->create($userId, $this->encode($values, $userId));

        return ['id' => $id] + $values;
    }

    public function update(int $userId, int $id, array $data): array
    {
        $values = $this->validate($data);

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

    private function validate(array $data): array
    {
        $errors = [];
        $kind = $data['kind'] ?? null;
        $amount = $data['amountCents'] ?? null;
        $description = $this->text($data['description'] ?? null);
        $category = $data['category'] ?? null;
        $date = $data['date'] ?? null;
        $account = $this->text($data['account'] ?? null);

        if (!in_array($kind, ['income', 'expense'], true)) $errors['kind'] = 'Selecione o que entrou ou saiu.';
        if (!is_int($amount) || $amount < 1 || $amount > 999999999) $errors['amountCents'] = 'Informe um valor entre R$ 0,01 e R$ 9.999.999,99.';
        if (preg_match('/\A[^\x00-\x1F\x7F]{1,120}\z/u', $description) !== 1) $errors['description'] = 'Informe uma descrição de até 120 caracteres.';
        if (!is_string($category) || !in_array($category, array_column(self::CATEGORIES, 'id'), true)) $errors['category'] = 'Selecione uma categoria.';
        if (!is_string($date) || !preg_match('/\A(\d{4})-(\d{2})-(\d{2})\z/', $date, $parts) || !checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])) $errors['date'] = 'Informe uma data válida.';
        if ((isset($data['account']) && $data['account'] !== null && !is_string($data['account'])) || preg_match('/\A[^\x00-\x1F\x7F]{0,80}\z/u', $account) !== 1) $errors['account'] = 'Use até 80 caracteres para a conta.';

        if ($errors !== []) throw new ApiException(422, 'Confira os dados do lançamento.', $errors);

        return ['kind' => $kind, 'amountCents' => $amount, 'description' => $description, 'category' => $category, 'date' => $date, 'account' => $account === '' ? null : $account];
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

        return ['id' => (int) $row['id']] + $values;
    }
}
