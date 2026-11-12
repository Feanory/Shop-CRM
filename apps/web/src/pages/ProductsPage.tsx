import type { Product } from '@crm/shared';
import { Paper, Stack, TextInput, Title } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { createProduct, getProducts } from '../api/products';
import { ProductForm } from '../components/ProductForm';
import { ProductsTable } from '../components/ProductsTable';
import type { NewProduct } from '../types/product';
import { notifyError, notifySuccess } from '../utils/notify';

/** Wait this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 250;

export const ProductsPage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      getProducts(search).then(setProducts).catch(notifyError);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const handleCreate = async (product: NewProduct): Promise<boolean> => {
    try {
      await createProduct(product);
      setProducts(await getProducts(search));
      notifySuccess(`Товар «${product.name}» додано`);
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  return (
    <Stack>
      <Title order={2}>Товари</Title>
      <TextInput
        leftSection={<IconSearch size={18} />}
        placeholder="Пошук: назва, бренд, артикул, нота аромату"
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
      />
      <Paper withBorder p="md" radius="md">
        <ProductsTable products={products} />
      </Paper>

      <Title order={3}>Новий товар</Title>
      <Paper withBorder p="md" radius="md">
        <ProductForm onSubmit={handleCreate} />
      </Paper>
    </Stack>
  );
};
