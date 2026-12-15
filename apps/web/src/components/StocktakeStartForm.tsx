import type { CreateStocktakeRequest, StocktakeScope } from '@crm/shared';
import { Button, List, Radio, Select, Stack, Text, TextInput } from '@mantine/core';
import { useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';

interface StocktakeStartFormProps {
  brands: string[];
  categories: string[];
  onSubmit: (request: CreateStocktakeRequest) => void;
  busy?: boolean;
}

/** Asks what to count and starts a stocktake. */
export const StocktakeStartForm = ({ brands, categories, onSubmit, busy = false }: StocktakeStartFormProps) => {
  const { t } = useTranslation();
  const [scope, setScope] = useState<StocktakeScope>('ALL');
  const [scopeValue, setScopeValue] = useState<string | null>(null);
  const [note, setNote] = useState('');
  /** Only whether the value is missing: the text is chosen at render, so it follows the language. */
  const [missing, setMissing] = useState(false);

  const needsBrand = scope === 'BRAND';
  const needsCategory = scope === 'CATEGORY';
  const scopeChoices: { value: StocktakeScope; label: string; description: string }[] = [
    { value: 'ALL', label: t('stocktakes.scope.ALL'), description: t('stocktakes.scopeAllHint') },
    { value: 'BRAND', label: t('stocktakes.scopeBrandChoice'), description: t('stocktakes.scopeBrandHint') },
    { value: 'CATEGORY', label: t('stocktakes.scopeCategoryChoice'), description: t('stocktakes.scopeCategoryHint') },
    { value: 'CUSTOM', label: t('stocktakes.scope.CUSTOM'), description: t('stocktakes.scopeCustomHint') },
  ];
  let error: string | null = null;
  if (missing && needsBrand) {
    error = t('stocktakes.chooseBrand');
  }
  if (missing && needsCategory) {
    error = t('stocktakes.chooseCategory');
  }

  const handleScopeChange = (value: string) => {
    setScope(value as StocktakeScope);
    setScopeValue(null);
    setMissing(false);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if ((needsBrand || needsCategory) && !scopeValue) {
      setMissing(true);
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
          <Text fw={500}>{t('stocktakes.howItWorks')}</Text>
          <List type="ordered" size="sm" spacing={2}>
            <List.Item>{t('stocktakes.howStep1')}</List.Item>
            <List.Item>{t('stocktakes.howStep2')}</List.Item>
            <List.Item>{t('stocktakes.howStep3')}</List.Item>
          </List>
          <Text size="sm" c="dimmed">
            {t('stocktakes.howSelling')}
          </Text>
        </Stack>

        <Radio.Group label={t('stocktakes.whatToCount')} value={scope} onChange={handleScopeChange}>
          <Stack gap="xs" mt="xs">
            {scopeChoices.map((choice) => (
              <Radio key={choice.value} value={choice.value} label={choice.label} description={choice.description} />
            ))}
          </Stack>
        </Radio.Group>

        {needsBrand && (
          <Select
            label={t('stocktakes.brand')}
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
            label={t('stocktakes.category')}
            withAsterisk
            searchable
            data={categories}
            value={scopeValue}
            onChange={setScopeValue}
            error={error}
          />
        )}

        <TextInput
          label={t('stocktakes.comment')}
          placeholder={t('stocktakes.commentPlaceholder')}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />

        <Button type="submit" loading={busy}>
          {t('stocktakes.start')}
        </Button>
      </Stack>
    </form>
  );
};
