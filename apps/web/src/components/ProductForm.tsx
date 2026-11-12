import type { FormEvent } from 'react';
import type { NewProduct } from '../types/product';
import { readProductForm } from '../utils/productForm';

interface ProductFormProps {
  /** Saves the product. Returns true on success, then the form is cleared. */
  onSubmit: (product: NewProduct) => Promise<boolean>;
}

export function ProductForm({ onSubmit }: ProductFormProps) {
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget; // read it before `await`: React clears currentTarget after
    const saved = await onSubmit(readProductForm(new FormData(form)));
    if (saved) {
      form.reset();
    }
  }

  return (
    <form className="grid-form" onSubmit={handleSubmit}>
      <input name="sku" placeholder="Артикул" required />
      <input name="barcode" placeholder="Штрихкод" />
      <input name="name" placeholder="Назва" required />
      <input name="brand" placeholder="Бренд" />
      <input name="retailPrice" type="number" step="0.01" min="0" placeholder="Ціна" required />
      <input name="scentNotes" placeholder="Ноти через кому" />
      <button type="submit">Додати</button>
    </form>
  );
}
