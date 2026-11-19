import type { CreateStocktakeRequest, StocktakeScope } from '@crm/shared';
import { Button, List, Radio, Select, Stack, Text, TextInput } from '@mantine/core';
import { useState, type SubmitEvent } from 'react';

interface StocktakeStartFormProps {
  brands: string[];
  categories: string[];
  onSubmit: (request: CreateStocktakeRequest) => void;
  busy?: boolean;
}

const scopeChoices: { value: StocktakeScope; label: string; description: string }[] = [
  {
    value: 'ALL',
    label: 'Весь магазин',
    description: 'Список усіх товарів. Те, що не знайдете, в кінці можна списати.',
  },
  { value: 'BRAND', label: 'Один бренд', description: 'Список товарів вибраного бренду.' },
  { value: 'CATEGORY', label: 'Одна категорія', description: 'Список товарів вибраної категорії.' },
  {
    value: 'CUSTOM',
    label: 'Довільні товари',
    description: 'Порожній список: зміняться лише ті товари, які ви відскануєте.',
  },
];

/** Asks what to count and starts a stocktake. */
export const StocktakeStartForm = ({ brands, categories, onSubmit, busy = false }: StocktakeStartFormProps) => {
  const [scope, setScope] = useState<StocktakeScope>('ALL');
  const [scopeValue, setScopeValue] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const needsBrand = scope === 'BRAND';
  const needsCategory = scope === 'CATEGORY';

  const handleScopeChange = (value: string) => {
    setScope(value as StocktakeScope);
    setScopeValue(null);
    setError(null);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if ((needsBrand || needsCategory) && !scopeValue) {
      setError(needsBrand ? 'Виберіть бренд' : 'Виберіть категорію');
      return;
    }
    let value: string | null = null;
    if (needsBrand || needsCategory) {
      value = scopeValue;
    }
    onSubmit({ scope, scopeValue: value, note: note.trim() || null });
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack>
        <Stack gap={4}>
          <Text fw={500}>Як це працює</Text>
          <List type="ordered" size="sm" spacing={2}>
            <List.Item>Скануйте товари на полицях: кожне сканування додає 1 шт.</List.Item>
            <List.Item>Перевірте розбіжності: чого не вистачає, а чого більше, ніж у програмі.</List.Item>
            <List.Item>Проведіть ревізію: залишки в програмі стануть такими, як ви порахували.</List.Item>
          </List>
          <Text size="sm" c="dimmed">
            Продавати можна й під час ревізії: продажі після підрахунку товару враховуються автоматично.
          </Text>
        </Stack>

        <Radio.Group label="Що рахуємо?" value={scope} onChange={handleScopeChange}>
          <Stack gap="xs" mt="xs">
            {scopeChoices.map((choice) => (
              <Radio key={choice.value} value={choice.value} label={choice.label} description={choice.description} />
            ))}
          </Stack>
        </Radio.Group>

        {needsBrand && (
          <Select
            label="Бренд"
            withAsterisk
            searchable
            data={brands}
            value={scopeValue}
            onChange={setScopeValue}
            error={error}
          />
        )}
        {needsCategory && (
          <Select
            label="Категорія"
            withAsterisk
            searchable
            data={categories}
            value={scopeValue}
            onChange={setScopeValue}
            error={error}
          />
        )}

        <TextInput
          label="Коментар"
          placeholder="Наприклад: вітрина біля каси"
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />

        <Button type="submit" loading={busy}>
          Почати ревізію
        </Button>
      </Stack>
    </form>
  );
};
