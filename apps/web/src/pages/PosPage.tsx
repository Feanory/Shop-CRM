import type { PaymentMethod, Product } from '@crm/shared';
import { Grid, Paper, Stack, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getProductByBarcode, getProducts } from '../api/products';
import { createSale } from '../api/sales';
import { BarcodeForm } from '../components/BarcodeForm';
import { CartTable } from '../components/CartTable';
import { CheckoutBar } from '../components/CheckoutBar';
import { ProductPicker } from '../components/ProductPicker';
import { useFormat } from '../hooks/useFormat';
import { useLanguage } from '../hooks/useLanguage';
import { useLoad } from '../hooks/useLoad';
import type { CartDiscount, CartLine } from '../types/cart';
import {
  addToCart,
  cartTotal,
  changeQuantity,
  hasInvalidLineDiscount,
  hasReceiptContent,
  setLineDiscount,
  toSaleItems,
} from '../utils/cart';
import { toSaleDiscount } from '../utils/discount';
import { fiscalStatusLabel } from '../utils/fiscalStatus';
import { notifyError, notifySuccess } from '../utils/notify';

const NO_DISCOUNT: CartDiscount = { mode: 'percent', value: 0 };
const SEARCH_DELAY_MS = 300;
const SEARCH_RESULTS = 8;

/** Checkout: scan products into the cart, optionally give a discount, then pay by cash or card. */
export const PosPage = () => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const { language } = useLanguage();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [phone, setPhone] = useState('');
  const [discount, setDiscount] = useState<CartDiscount>(NO_DISCOUNT);
  const [paying, setPaying] = useState(false);
  const [search, setSearch] = useState('');
  const barcodeInput = useRef<HTMLInputElement>(null);

  const [debouncedSearch] = useDebouncedValue(search, SEARCH_DELAY_MS);
  const text = search.trim();
  const debouncedText = debouncedSearch.trim();
  const found = useLoad(() => {
    if (debouncedText === '') {
      return Promise.resolve(null);
    }
    return getProducts({ q: debouncedText, pageSize: SEARCH_RESULTS }).then((page) => ({
      query: debouncedText,
      items: page.items,
    }));
  }, [debouncedText]);
  const answered = text !== '' && found.data?.query === text;
  const results = answered && found.data ? found.data.items : [];
  const searching = text !== '' && !answered && (text !== debouncedText || found.loading);

  const handleScan = async (barcode: string) => {
    try {
      const product = await getProductByBarcode(barcode);
      if (product.isActive === false) {
        notifyError(new Error(t('errors.PRODUCT_ARCHIVED', { name: product.name })));
        return;
      }
      setCart((current) => addToCart(current, product));
    } catch (error) {
      notifyError(error);
    }
  };

  const handlePick = (product: Product) => {
    setCart((current) => addToCart(current, product));
    setSearch('');
    barcodeInput.current?.focus();
  };

  const handleChangeQuantity = (productId: number, delta: number) => {
    setCart((current) => changeQuantity(current, productId, delta));
  };

  const handleChangeDiscount = (productId: number, lineDiscount: CartDiscount) => {
    setCart((current) => setLineDiscount(current, productId, lineDiscount));
  };

  // Interim: T-07 replaces this with a confirmation and useSavedCart.
  const handleClear = () => {
    setCart([]);
    setPhone('');
    setDiscount(NO_DISCOUNT);
  };

  const handlePay = async (paymentMethod: PaymentMethod) => {
    setPaying(true);
    try {
      const sale = await createSale({
        items: toSaleItems(cart),
        paymentMethod,
        customerPhone: phone || undefined,
        ...toSaleDiscount(discount),
      });
      setCart([]);
      setPhone('');
      setDiscount(NO_DISCOUNT);
      notifySuccess(
        t('pos.saleDone', {
          id: sale.id,
          total: formatMoney(sale.total),
          status: fiscalStatusLabel(sale.fiscalStatus, language),
        }),
      );
    } catch (error) {
      notifyError(error);
    } finally {
      setPaying(false);
      barcodeInput.current?.focus();
    }
  };

  return (
    <Stack>
      <Title order={2}>{t('pos.title')}</Title>
      <Grid gap="lg" align="flex-start">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <Stack>
            <BarcodeForm ref={barcodeInput} onScan={handleScan} />
            <ProductPicker
              search={search}
              onSearchChange={setSearch}
              results={results}
              loading={searching}
              answered={answered}
              onPick={handlePick}
              price="retail"
              showBrand
            />
            <Paper withBorder p="md">
              <CartTable cart={cart} onChangeQuantity={handleChangeQuantity} onChangeDiscount={handleChangeDiscount} />
            </Paper>
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }} pos={{ md: 'sticky' }} top={84}>
          <Paper withBorder p="lg">
            <CheckoutBar
              phone={phone}
              onPhoneChange={setPhone}
              subtotal={cartTotal(cart)}
              discount={discount}
              onDiscountChange={setDiscount}
              disabled={cart.length === 0 || hasInvalidLineDiscount(cart)}
              paying={paying}
              onPay={handlePay}
              onClear={handleClear}
              clearDisabled={!hasReceiptContent(cart, phone, discount)}
            />
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
};
