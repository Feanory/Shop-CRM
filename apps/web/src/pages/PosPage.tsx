import { useRef, useState } from 'react';
import type { PaymentMethod } from '@crm/shared';
import { getProductByBarcode } from '../api/products';
import { createSale } from '../api/sales';
import { BarcodeForm } from '../components/BarcodeForm';
import { CartTable } from '../components/CartTable';
import { CheckoutBar } from '../components/CheckoutBar';
import { Message } from '../components/Message';
import type { CartLine } from '../types/cart';
import { addToCart, cartTotal, changeQuantity, toSaleItems } from '../utils/cart';
import { errorMessage } from '../utils/errorMessage';
import { formatMoney } from '../utils/money';

/** Checkout: scan products into the cart, then pay by cash or card. */
export function PosPage() {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const barcodeInput = useRef<HTMLInputElement>(null);

  async function handleScan(barcode: string) {
    try {
      const product = await getProductByBarcode(barcode);
      setCart((current) => addToCart(current, product));
      setMessage(null);
    } catch (error) {
      setMessage(errorMessage(error));
    }
  }

  function handleChangeQuantity(productId: number, delta: number) {
    setCart((current) => changeQuantity(current, productId, delta));
  }

  async function handlePay(paymentMethod: PaymentMethod) {
    setPaying(true);
    try {
      const sale = await createSale({
        items: toSaleItems(cart),
        paymentMethod,
        customerPhone: phone || undefined,
      });
      setCart([]);
      setPhone('');
      setMessage(`Чек №${sale.id} на ${formatMoney(sale.total)} (фіскалізація: ${sale.fiscalStatus})`);
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setPaying(false);
      barcodeInput.current?.focus();
    }
  }

  return (
    <section className="pos">
      <BarcodeForm ref={barcodeInput} onScan={handleScan} />
      <CartTable cart={cart} onChangeQuantity={handleChangeQuantity} />
      <CheckoutBar
        phone={phone}
        onPhoneChange={setPhone}
        total={cartTotal(cart)}
        disabled={cart.length === 0 || paying}
        onPay={handlePay}
      />
      <Message text={message} />
    </section>
  );
}
