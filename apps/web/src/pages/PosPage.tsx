import type { PaymentMethod, Product, SalesChannel } from '@crm/shared';
import { Grid, Paper, Stack, Title } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { setChannelSurcharge } from '../api/channelSurcharge';
import { getProductByBarcode, getProducts } from '../api/products';
import { ApiError } from '../api/request';
import { createSale } from '../api/sales';
import { BarcodeForm } from '../components/BarcodeForm';
import { CartTable } from '../components/CartTable';
import { ChannelBar } from '../components/ChannelBar';
import { CheckoutBar } from '../components/CheckoutBar';
import { ProductPicker } from '../components/ProductPicker';
import { useCartRefresh } from '../hooks/useCartRefresh';
import { useFormat } from '../hooks/useFormat';
import { useLanguage } from '../hooks/useLanguage';
import { useLoad } from '../hooks/useLoad';
import { useSavedCart } from '../hooks/useSavedCart';
import type { CartDiscount } from '../types/cart';
import {
  addToCart,
  cartTotal,
  changeQuantity,
  hasInvalidLineDiscount,
  hasReceiptContent,
  setLineDiscount,
  setLineUnitPrice,
  toSaleItems,
} from '../utils/cart';
import { surchargeOf } from '../utils/channelPrice';
import { toSaleDiscount } from '../utils/discount';
import { confirmAction } from '../utils/confirm';
import { fiscalStatusLabel } from '../utils/fiscalStatus';
import { notifyError, notifySuccess } from '../utils/notify';

interface PosPageProps {
  userId: number;
}

const SEARCH_DELAY_MS = 300;
const SEARCH_RESULTS = 8;

/** The API compares this percent with the current one; an Instagram sale has none. */
const horoshopPercent = (channel: SalesChannel, percent: number | null): { surchargePercent?: number } =>
  channel === 'HOROSHOP' && percent !== null ? { surchargePercent: percent } : {};

/** Checkout: pick the channel, scan products into the cart, optionally correct a price or give a discount, then pay by cash or card. */
export const PosPage = ({ userId }: PosPageProps) => {
  const { t } = useTranslation();
  const { formatDiscount, formatMoney } = useFormat();
  const { language } = useLanguage();
  const {
    cart,
    phone,
    discount,
    channel,
    surchargePercent,
    restored,
    setCart,
    setPhone,
    setDiscount,
    setChannel,
    setSurchargePercent,
    clear,
    startPayment,
    finishPayment,
    applyRefresh,
  } = useSavedCart(userId);
  const { refreshing, surchargeStatus, refresh } = useCartRefresh({
    restored,
    cart,
    channel,
    surchargePercent,
    applyRefresh,
    setSurchargePercent,
  });
  const surcharge = surchargeOf(channel, surchargePercent);
  /** A Horoshop receipt needs the current percent; Instagram sells without it. */
  const pricesUnknown = channel === 'HOROSHOP' && surchargeStatus !== 'ready';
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

  const handleChangePrice = (productId: number, unitPrice: number | undefined) => {
    setCart((current) => setLineUnitPrice(current, productId, unitPrice));
  };

  const handleSaveSurcharge = async (percent: number): Promise<boolean> => {
    try {
      const saved = Number((await setChannelSurcharge({ percent })).percent);
      setSurchargePercent(saved);
      notifySuccess(t('pos.channel.saved', { percent: formatDiscount({ mode: 'percent', value: saved }) }));
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleClear = async () => {
    const confirmed = await confirmAction({
      title: t('pos.clear.confirmTitle'),
      message: t('pos.clear.confirmMessage'),
      confirmLabel: t('pos.clear.confirmLabel'),
      danger: true,
    });
    if (confirmed) {
      clear();
    }
  };

  const handlePay = async (paymentMethod: PaymentMethod) => {
    setPaying(true);
    const ticket = startPayment();
    try {
      const sale = await createSale({
        items: toSaleItems(cart),
        channel,
        ...horoshopPercent(channel, surchargePercent),
        paymentMethod,
        customerPhone: phone || undefined,
        ...toSaleDiscount(discount),
      });
      finishPayment(ticket, true);
      notifySuccess(
        t('pos.saleDone', {
          id: sale.id,
          total: formatMoney(sale.total),
          status: fiscalStatusLabel(sale.fiscalStatus, language),
        }),
      );
    } catch (error) {
      finishPayment(ticket, false);
      notifyError(error);
      if (error instanceof ApiError && error.code === 'PRICES_CHANGED') {
        await refresh();
      }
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
            <ChannelBar
              channel={channel}
              onChannelChange={setChannel}
              surchargeStatus={surchargeStatus}
              surchargePercent={surchargePercent}
              onSaveSurcharge={handleSaveSurcharge}
              onRetry={refresh}
              disabled={paying}
            />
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
              <CartTable
                cart={cart}
                surchargePercent={surcharge}
                onChangeQuantity={handleChangeQuantity}
                onChangePrice={handleChangePrice}
                onChangeDiscount={handleChangeDiscount}
              />
            </Paper>
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }} pos={{ md: 'sticky' }} top={84}>
          <Paper withBorder p="lg">
            <CheckoutBar
              phone={phone}
              onPhoneChange={setPhone}
              subtotal={cartTotal(cart, surcharge)}
              discount={discount}
              onDiscountChange={setDiscount}
              disabled={cart.length === 0 || hasInvalidLineDiscount(cart, surcharge) || refreshing || pricesUnknown}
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
