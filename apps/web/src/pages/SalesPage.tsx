import type { CreateSaleReturnRequest, SaleDetail, SaleListItem, SalesChannel } from '@crm/shared';
import { Button, Group, LoadingOverlay, Modal, Paper, Stack, TextInput, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArrowLeft } from '@tabler/icons-react';
import { useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { createSaleReturn, getSale, getSales, updateSaleChannel } from '../api/sales';
import { ReturnForm } from '../components/ReturnForm';
import { SaleCard } from '../components/SaleCard';
import { SalesTable } from '../components/SalesTable';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../hooks/useLanguage';
import { useLoad } from '../hooks/useLoad';
import { useIsCompact } from '../hooks/useIsCompact';
import { todayIso } from '../utils/date';
import { notifyError, notifySuccess } from '../utils/notify';
import { salesChannelLabel } from '../utils/salesChannel';
import { returnSuccessMessage } from '../utils/returnMessage';

/** Sales of a day, and one sale's card where a return can be made. */
export const SalesPage = () => {
  const isCompact = useIsCompact();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const [date, setDate] = useState(todayIso());
  const [saleNumber, setSaleNumber] = useState('');
  const [opened, setOpened] = useState<SaleDetail | null>(null);
  /** Bumped to reload the list after a return or a new channel. */
  const [reloadKey, setReloadKey] = useState(0);
  const [savingChannel, setSavingChannel] = useState(false);
  const [returnOpened, returnModal] = useDisclosure(false);

  const list = useLoad(() => {
    if (!date) {
      return Promise.resolve<SaleListItem[]>([]);
    }
    return getSales(date);
  }, [date, reloadKey]);

  const openSale = async (id: number) => {
    try {
      setOpened(await getSale(id));
    } catch (error) {
      notifyError(error);
    }
  };

  const handleSearch = () => {
    if (!saleNumber) {
      return;
    }
    openSale(Number(saleNumber));
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleSearch();
    }
  };

  const handleNumberChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSaleNumber(event.currentTarget.value.replace(/\D/g, ''));
  };

  const handleReturn = async (request: CreateSaleReturnRequest): Promise<boolean> => {
    if (!opened) {
      return false;
    }
    let saleReturn;
    try {
      saleReturn = await createSaleReturn(opened.id, request);
    } catch (error) {
      notifyError(error);
      return false;
    }
    returnModal.close();
    notifySuccess(returnSuccessMessage(saleReturn, language));
    try {
      setOpened(await getSale(opened.id));
    } catch (error) {
      notifyError(error);
    }
    setReloadKey((key) => key + 1);
    return true;
  };

  const handleChannelChange = async (channel: SalesChannel) => {
    if (!opened) {
      return;
    }
    setSavingChannel(true);
    try {
      const saved = await updateSaleChannel(opened.id, { channel });
      // The user may have gone back or opened another sale meanwhile.
      setOpened((current) => (current?.id === saved.id ? saved : current));
      setReloadKey((key) => key + 1);
      notifySuccess(t('sales.channelSaved', { id: opened.id, channel: salesChannelLabel(channel, language) }));
    } catch (error) {
      notifyError(error);
    } finally {
      setSavingChannel(false);
    }
  };

  if (opened) {
    return (
      <Stack>
        <Group>
          <Button variant="subtle" leftSection={<IconArrowLeft size={18} />} onClick={() => setOpened(null)}>
            {t('sales.backToList')}
          </Button>
        </Group>
        <Paper withBorder p="md" radius="md">
          <SaleCard
            sale={opened}
            onReturn={returnModal.open}
            onChannelChange={handleChannelChange}
            savingChannel={savingChannel}
          />
        </Paper>
        <Modal
          opened={returnOpened}
          onClose={returnModal.close}
          title={t('sales.returnAction')}
          size="xl"
          fullScreen={isCompact}
        >
          <ReturnForm sale={opened} onSubmit={handleReturn} />
        </Modal>
      </Stack>
    );
  }

  return (
    <Stack>
      <Title order={2}>{t('sales.title')}</Title>
      <Group align="flex-end" gap="sm">
        <TextInput
          type="date"
          label={t('sales.date')}
          value={date}
          onChange={(event) => setDate(event.currentTarget.value)}
        />
        <TextInput
          label={t('sales.saleNumber')}
          inputMode="numeric"
          value={saleNumber}
          onChange={handleNumberChange}
          onKeyDown={handleSearchKeyDown}
        />
        <Button onClick={handleSearch}>{t('sales.find')}</Button>
      </Group>
      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={list.loading} overlayProps={{ blur: 1 }} />
        {list.data && <SalesTable sales={list.data} onOpen={(sale) => openSale(sale.id)} />}
      </Paper>
    </Stack>
  );
};
