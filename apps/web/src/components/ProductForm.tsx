import { Button, Group, NumberInput, SimpleGrid, TagsInput, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import type { NewProduct } from '../types/product';
import { emptyProductForm, productFormRules, toNewProduct, type ProductFormValues } from '../utils/productForm';

interface ProductFormProps {
  /** Saves the product. Returns true on success, then the form is cleared. */
  onSubmit: (product: NewProduct) => Promise<boolean>;
}

export const ProductForm = ({ onSubmit }: ProductFormProps) => {
  const form = useForm<ProductFormValues>({
    mode: 'uncontrolled',
    initialValues: emptyProductForm,
    validate: productFormRules,
  });

  const handleSubmit = async (values: ProductFormValues) => {
    const saved = await onSubmit(toNewProduct(values));
    if (saved) {
      form.reset();
    }
  };

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <TextInput label="Артикул" withAsterisk key={form.key('sku')} {...form.getInputProps('sku')} />
        <TextInput label="Назва" withAsterisk key={form.key('name')} {...form.getInputProps('name')} />
        <NumberInput
          label="Ціна, грн"
          withAsterisk
          min={0}
          decimalScale={2}
          hideControls
          key={form.key('retailPrice')}
          {...form.getInputProps('retailPrice')}
        />
        <TextInput label="Штрихкод" key={form.key('barcode')} {...form.getInputProps('barcode')} />
        <TextInput label="Бренд" key={form.key('brand')} {...form.getInputProps('brand')} />
        <TagsInput
          label="Ноти аромату"
          placeholder="Enter після кожної"
          key={form.key('scentNotes')}
          {...form.getInputProps('scentNotes')}
        />
      </SimpleGrid>
      <Group justify="flex-end" mt="md">
        <Button type="submit">Додати товар</Button>
      </Group>
    </form>
  );
};
