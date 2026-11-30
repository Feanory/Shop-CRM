import { Autocomplete, Button, Group, NumberInput, SimpleGrid, TagsInput, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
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
  submitLabel = 'Додати товар',
  resetOnSuccess = true,
  brands = [],
  categories = [],
  showCost = true,
}: ProductFormProps) => {
  const [saving, setSaving] = useState(false);
  const form = useForm<ProductFormValues>({
    mode: 'uncontrolled',
    initialValues,
    validate: productFormRules,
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
        <TextInput label="Артикул" withAsterisk key={form.key('sku')} {...form.getInputProps('sku')} />
        <TextInput label="Назва" withAsterisk key={form.key('name')} {...form.getInputProps('name')} />
        <TextInput label="Штрихкод" key={form.key('barcode')} {...form.getInputProps('barcode')} />
        <Autocomplete label="Бренд" data={brands} key={form.key('brand')} {...form.getInputProps('brand')} />
        <Autocomplete
          label="Категорія"
          data={categories}
          key={form.key('category')}
          {...form.getInputProps('category')}
        />
        <NumberInput
          label="Мін. залишок"
          description="Нижче — товар у звіті «Закінчується»"
          min={0}
          allowDecimal={false}
          key={form.key('minStock')}
          {...form.getInputProps('minStock')}
        />
        {showCost && (
          <NumberInput
            label="Закупівельна ціна, грн"
            {...money}
            key={form.key('purchasePrice')}
            {...form.getInputProps('purchasePrice')}
          />
        )}
        <NumberInput
          label="Роздрібна ціна, грн"
          withAsterisk
          {...money}
          key={form.key('retailPrice')}
          {...form.getInputProps('retailPrice')}
        />
        <TagsInput
          label="Ноти аромату"
          placeholder="Enter після кожної"
          key={form.key('scentNotes')}
          {...form.getInputProps('scentNotes')}
        />
      </SimpleGrid>
      <Group justify="flex-end" mt="md">
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </Group>
    </form>
  );
};
