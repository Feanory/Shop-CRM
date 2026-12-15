import { Autocomplete, Button, Group, NumberInput, SimpleGrid, TagsInput, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../hooks/useLanguage';
import type { NewProduct } from '../types/product';
import { emptyProductForm, productFormRules, toNewProduct, type ProductFormValues } from '../utils/productForm';

interface ProductFormProps {
  /** Saves the product. Returns true on success. */
  onSubmit: (product: NewProduct) => Promise<boolean>;
  /** Editing: the current values. Creating: leave empty. */
  initialValues?: ProductFormValues;
  submitLabel?: string;
  /** Clear the form after a successful save (for "add another"). */
  resetOnSuccess?: boolean;
  /** Existing brands and categories, suggested while typing. */
  brands?: string[];
  categories?: string[];
  /** Show the purchase price field. Off for sellers. */
  showCost?: boolean;
}

export const ProductForm = ({
  onSubmit,
  initialValues = emptyProductForm,
  submitLabel,
  resetOnSuccess = true,
  brands = [],
  categories = [],
  showCost = true,
}: ProductFormProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [saving, setSaving] = useState(false);
  const form = useForm<ProductFormValues>({
    mode: 'uncontrolled',
    initialValues,
    validate: productFormRules(language),
  });

  const handleSubmit = async (values: ProductFormValues) => {
    setSaving(true);
    const saved = await onSubmit(toNewProduct(values, { showCost }));
    setSaving(false);
    if (saved && resetOnSuccess) {
      form.reset();
    }
  };

  const money = { min: 0, decimalScale: 2, hideControls: true, thousandSeparator: ' ' };

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>
        <TextInput label={t('products.form.sku')} withAsterisk key={form.key('sku')} {...form.getInputProps('sku')} />
        <TextInput
          label={t('products.form.name')}
          withAsterisk
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <TextInput label={t('products.form.barcode')} key={form.key('barcode')} {...form.getInputProps('barcode')} />
        <Autocomplete
          label={t('products.form.brand')}
          data={brands}
          key={form.key('brand')}
          {...form.getInputProps('brand')}
        />
        <Autocomplete
          label={t('products.form.category')}
          data={categories}
          key={form.key('category')}
          {...form.getInputProps('category')}
        />
        <NumberInput
          label={t('products.form.minStock')}
          description={t('products.form.minStockHint')}
          min={0}
          allowDecimal={false}
          key={form.key('minStock')}
          {...form.getInputProps('minStock')}
        />
        {showCost && (
          <NumberInput
            label={t('products.form.purchasePrice')}
            {...money}
            key={form.key('purchasePrice')}
            {...form.getInputProps('purchasePrice')}
          />
        )}
        <NumberInput
          label={t('products.form.retailPrice')}
          withAsterisk
          {...money}
          key={form.key('retailPrice')}
          {...form.getInputProps('retailPrice')}
        />
        <TagsInput
          label={t('products.form.scentNotes')}
          placeholder={t('products.form.scentNotesPlaceholder')}
          key={form.key('scentNotes')}
          {...form.getInputProps('scentNotes')}
        />
      </SimpleGrid>
      <Group justify="flex-end" mt="md">
        <Button type="submit" loading={saving}>
          {submitLabel ?? t('products.form.submit')}
        </Button>
      </Group>
    </form>
  );
};
