import { useRef, useState, type FormEvent } from 'react';
import type { PaymentMethod, Product } from '@crm/shared';
import { api, uah } from '../api';

interface CartLine {
  product: Product;
  quantity: number;
}

/**
 * Checkout screen. A USB barcode scanner acts as a keyboard:
 * it types the code into the focused input and presses Enter.
 */
export function PosPage() {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const total = cart.reduce((sum, l) => sum + Number(l.product.retailPrice) * l.quantity, 0);

  async function onScan(e: FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    try {
      const product = await api.productByBarcode(code.trim());
      setCart((prev) => {
        const existing = prev.find((l) => l.product.id === product.id);
        return existing
          ? prev.map((l) => (l === existing ? { ...l, quantity: l.quantity + 1 } : l))
          : [...prev, { product, quantity: 1 }];
      });
      setMessage(null);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setCode('');
      inputRef.current?.focus();
    }
  }

  function changeQty(id: number, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.product.id === id ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  }

  async function pay(paymentMethod: PaymentMethod) {
    setBusy(true);
    try {
      const sale = await api.createSale({
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
        paymentMethod,
        customerPhone: phone || undefined,
      });
      setCart([]);
      setPhone('');
      setMessage(`Чек №${sale.id} на ${uah(sale.total)} (фіскалізація: ${sale.fiscalStatus})`);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  return (
    <section className="pos">
      <form onSubmit={onScan}>
        <input
          ref={inputRef}
          autoFocus
          placeholder="Скануйте штрихкод або введіть вручну"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </form>

      <table>
        <thead>
          <tr>
            <th>Товар</th>
            <th>Ціна</th>
            <th>К-сть</th>
            <th>Сума</th>
          </tr>
        </thead>
        <tbody>
          {cart.map((l) => (
            <tr key={l.product.id}>
              <td>{l.product.name}</td>
              <td>{uah(l.product.retailPrice)}</td>
              <td>
                <button onClick={() => changeQty(l.product.id, -1)}>−</button> {l.quantity}{' '}
                <button onClick={() => changeQty(l.product.id, 1)}>+</button>
              </td>
              <td>{uah(Number(l.product.retailPrice) * l.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="pos-footer">
        <input
          placeholder="Телефон клієнта (необов'язково)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <strong className="total">Разом: {uah(total)}</strong>
        <button disabled={!cart.length || busy} onClick={() => pay('CASH')}>
          Готівка
        </button>
        <button disabled={!cart.length || busy} onClick={() => pay('CARD')}>
          Картка
        </button>
      </div>

      {message && <p className="message">{message}</p>}
    </section>
  );
}
