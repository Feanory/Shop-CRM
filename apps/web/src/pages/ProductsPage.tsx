import { useEffect, useState } from 'react';
import type { Product } from '@crm/shared';
import { createProduct, getProducts } from '../api/products';
import { Message } from '../components/Message';
import { ProductForm } from '../components/ProductForm';
import { ProductsTable } from '../components/ProductsTable';
import type { NewProduct } from '../types/product';
import { errorMessage } from '../utils/errorMessage';

/** Wait this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 250;

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      getProducts(search)
        .then(setProducts)
        .catch((loadError) => setError(errorMessage(loadError)));
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  async function handleCreate(product: NewProduct): Promise<boolean> {
    try {
      await createProduct(product);
      setProducts(await getProducts(search));
      setError(null);
      return true;
    } catch (createError) {
      setError(errorMessage(createError));
      return false;
    }
  }

  return (
    <section>
      <input
        placeholder="Пошук: назва, бренд, артикул, нота аромату"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <ProductsTable products={products} />

      <h3>Новий товар</h3>
      <ProductForm onSubmit={handleCreate} />
      <Message text={error} />
    </section>
  );
}
