import { useEffect, useState, type FormEvent } from 'react';
import type { Product } from '@crm/shared';
import { api, uah } from '../api';

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = (query = q) => api.products(query).then(setProducts).catch((e) => setError(e.message));

  useEffect(() => {
    const t = setTimeout(() => load(q), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget; // currentTarget is null after await
    const f = new FormData(form);
    try {
      await api.createProduct({
        sku: String(f.get('sku')),
        barcode: String(f.get('barcode') || '') || null,
        name: String(f.get('name')),
        brand: String(f.get('brand') || '') || null,
        retailPrice: Number(f.get('retailPrice')),
        scentNotes: String(f.get('scentNotes') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      form.reset();
      setError(null);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <section>
      <input placeholder="Пошук: назва, бренд, артикул, нота аромату" value={q} onChange={(e) => setQ(e.target.value)} />

      <table>
        <thead>
          <tr>
            <th>Артикул</th>
            <th>Назва</th>
            <th>Бренд</th>
            <th>Ноти</th>
            <th>Ціна</th>
            <th>Залишок</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className={p.stock <= p.minStock ? 'low' : ''}>
              <td>{p.sku}</td>
              <td>{p.name}</td>
              <td>{p.brand}</td>
              <td>{p.scentNotes.join(', ')}</td>
              <td>{uah(p.retailPrice)}</td>
              <td>{p.stock}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Новий товар</h3>
      <form className="grid-form" onSubmit={onCreate}>
        <input name="sku" placeholder="Артикул" required />
        <input name="barcode" placeholder="Штрихкод" />
        <input name="name" placeholder="Назва" required />
        <input name="brand" placeholder="Бренд" />
        <input name="retailPrice" type="number" step="0.01" placeholder="Ціна" required />
        <input name="scentNotes" placeholder="Ноти через кому" />
        <button type="submit">Додати</button>
      </form>
      {error && <p className="message">{error}</p>}
    </section>
  );
}
