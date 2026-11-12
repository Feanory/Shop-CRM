import type { PaymentMethod } from '@crm/shared';
import { Paper, Stack, Title } from '@mantine/core';
import { useRef, useState } from 'react';
import { getProductByBarcode } from '../api/products';
import { createSale } from '../api/sales';
import { BarcodeForm } from '../components/BarcodeForm';
import { CartTable } from '../components/CartTable';
import { CheckoutBar } from '../components/CheckoutBar';
import type { CartLine } from '../types/cart';
import { addToCart, cartTotal, changeQuantity, toSaleItems } from '../utils/cart';
import { fiscalStatusLabel } from '../utils/fiscalStatus';
import { formatMoney } from '../utils/money';
import { notifyError, notifySuccess } from '../utils/notify';

/** Checkout: scan products into the cart, then pay by cash or card. */
export const PosPage = () => {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);
  const barcodeInput = useRef<HTMLInputElement>(null);

  const handleScan = async (barcode: string) => {
    try {
      const product = await getProductByBarcode(barcode);
      setCart((current) => addToCart(current, product));
    } catch (error) {
      notifyError(error);
    }
  };

  const handleChangeQuantity = (productId: number, delta: number) => {
    setCart((current) => changeQuantity(current, productId, delta));
  };

  const handlePay = async (paymentMethod: PaymentMethod) => {
    setPaying(true);
    try {
      const sale = await createSale({
        items: toSaleItems(cart),
        paymentMethod,
        customerPhone: phone || undefined,
      });
      setCart([]);
      setPhone('');
      notifySuccess(`Чек №${sale.id} на ${formatMoney(sale.total)}, ${fiscalStatusLabel(sale.fiscalStatus)}`);
    } catch (error) {
      notifyError(error);
    } finally {
      setPaying(false);
      barcodeInput.current?.focus();
    }
  };

  return (
    <Stack>
      <Title order={2}>Каса</Title>
      <BarcodeForm ref={barcodeInput} onScan={handleScan} />
      <Paper withBorder p="md" radius="md">
        <Stack>
          <CartTable cart={cart} onChangeQuantity={handleChangeQuantity} />
          <CheckoutBar
            phone={phone}
            onPhoneChange={setPhone}
            total={cartTotal(cart)}
            disabled={cart.length === 0}
            paying={paying}
            onPay={handlePay}
          />
        </Stack>
      </Paper>
    </Stack>
  );
};
