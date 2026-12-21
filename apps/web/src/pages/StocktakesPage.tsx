import type {
  CreateStocktakeRequest,
  Product,
  Stocktake,
  StocktakeCountResult,
  StocktakeItem,
  StocktakeStatus,
  StocktakeSummary as StocktakeRow,
  UncountedAction,
} from '@crm/shared';
import {
  Alert,
  Badge,
  Button,
  Group,
  LoadingOverlay,
  Modal,
  Paper,
  Select,
  Stack,
  Stepper,
  Text,
  Title,
} from '@mantine/core';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconArrowLeft, IconArrowRight, IconCircleCheck, IconPlayerPlay, IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getProductFilterOptions, getProducts } from '../api/products';
import {
  createStocktake,
  deleteStocktake,
  getStocktake,
  getStocktakes,
  postStocktake,
  removeStocktakeLine,
  scanStocktake,
  setStocktakeCount,
} from '../api/stocktakes';
import { StocktakeCountPanel } from '../components/StocktakeCountPanel';
import { StocktakePostDialog } from '../components/StocktakePostDialog';
import { StocktakeReviewTable } from '../components/StocktakeReviewTable';
import { StocktakeStartForm } from '../components/StocktakeStartForm';
import { StocktakeSummary } from '../components/StocktakeSummary';
import { StocktakesTable } from '../components/StocktakesTable';
import { TablePager } from '../components/TablePager';
import { useFormat } from '../hooks/useFormat';
import { useLanguage } from '../hooks/useLanguage';
import { useLoad } from '../hooks/useLoad';
import { i18n } from '../i18n';
import { confirmAction } from '../utils/confirm';
import { notifyError, notifySuccess } from '../utils/notify';
import { reviewTotals, removeLine, upsertLine } from '../utils/stocktake';
import {
  stocktakeScopeLabel,
  stocktakeStatusColor,
  stocktakeStatusLabel,
  stocktakeStatusOptions,
} from '../utils/stocktakeStatus';

/** Wait this long after the last keystroke before searching. */
const SEARCH_DELAY_MS = 300;
const SEARCH_RESULTS = 8;
const DEFAULT_PAGE_SIZE = 50;

/** Steps of an opened stocktake. A posted one is always on DONE. */
const COUNT_STEP = 0;
const REVIEW_STEP = 1;
const DONE_STEP = 2;

/** Stocktakes: the list, and one stocktake walked through count -> review -> done. */
export const StocktakesPage = () => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatDateTime } = useFormat();
  const [status, setStatus] = useState<StocktakeStatus | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  /** Bumped to reload the lists after a change. */
  const [reloadKey, setReloadKey] = useState(0);
  const [opened, setOpened] = useState<Stocktake | null>(null);
  const [step, setStep] = useState(COUNT_STEP);
  const [lastCounted, setLastCounted] = useState<StocktakeItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, SEARCH_DELAY_MS);
  const [startOpened, startModal] = useDisclosure(false);
  const [postOpened, postModal] = useDisclosure(false);

  const list = useLoad(
    () => getStocktakes({ status: status ?? undefined, page, pageSize }),
    [status, page, pageSize, reloadKey],
  );
  const active = useLoad(() => getStocktakes({ status: 'IN_PROGRESS', pageSize: 1 }), [reloadKey]);
  const filterOptions = useLoad(getProductFilterOptions, []);
  const found = useLoad(() => {
    const text = debouncedSearch.trim();
    if (!text) {
      return Promise.resolve(null);
    }
    return getProducts({ q: text, pageSize: SEARCH_RESULTS });
  }, [debouncedSearch]);

  const reloadLists = () => setReloadKey((key) => key + 1);

  const show = (stocktake: Stocktake, nextStep: number) => {
    setOpened(stocktake);
    setStep(stocktake.status === 'POSTED' ? DONE_STEP : nextStep);
  };

  const closeStocktake = () => {
    setOpened(null);
    setLastCounted(null);
    setSearch('');
    reloadLists();
  };

  const handleStatusChange = (value: string | null) => {
    setStatus(value as StocktakeStatus | null);
    setPage(1);
  };

  const handlePageSizeChange = (value: number) => {
    setPageSize(value);
    setPage(1);
  };

  const handleOpen = async (row: Pick<StocktakeRow, 'id'>) => {
    try {
      show(await getStocktake(row.id), COUNT_STEP);
    } catch (error) {
      notifyError(error);
    }
  };

  const handleStart = async (body: CreateStocktakeRequest) => {
    setBusy(true);
    try {
      const stocktake = await createStocktake(body);
      startModal.close();
      show(stocktake, COUNT_STEP);
      notifySuccess(i18n.t('stocktakes.started', { id: stocktake.id }));
      reloadLists();
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
    }
  };

  /** Puts a changed line from the API into the opened stocktake. */
  const applyCount = (result: StocktakeCountResult) => {
    setOpened((current) => {
      if (!current) {
        return current;
      }
      return { ...current, items: upsertLine(current.items, result.item) };
    });
    setLastCounted(result.item);
    if (result.addedOutsideScope && opened?.scope !== 'CUSTOM') {
      notifySuccess(i18n.t('stocktakes.addedOutsideScope', { name: result.item.product.name }));
    }
  };

  const handleScan = async (barcode: string) => {
    if (!opened) {
      return;
    }
    try {
      applyCount(await scanStocktake(opened.id, barcode));
    } catch (error) {
      notifyError(error);
    }
  };

  /** A product found by name counts as one scanned unit. */
  const handlePick = async (product: Product) => {
    if (!opened) {
      return;
    }
    const line = opened.items.find((item) => item.productId === product.id);
    const counted = (line?.counted ?? 0) + 1;
    try {
      applyCount(await setStocktakeCount(opened.id, product.id, counted));
    } catch (error) {
      notifyError(error);
    }
  };

  const handleSetCount = async (productId: number, counted: number | null) => {
    if (!opened) {
      return;
    }
    try {
      applyCount(await setStocktakeCount(opened.id, productId, counted));
    } catch (error) {
      notifyError(error);
    }
  };

  const handleRemoveLine = async (productId: number) => {
    if (!opened) {
      return;
    }
    try {
      await removeStocktakeLine(opened.id, productId);
      setOpened({ ...opened, items: removeLine(opened.items, productId) });
    } catch (error) {
      notifyError(error);
    }
  };

  /** Reloads the stocktake so the review shows the expected stock as of now. */
  const goToStep = async (nextStep: number) => {
    if (!opened) {
      return;
    }
    if (nextStep === COUNT_STEP) {
      setStep(COUNT_STEP);
      return;
    }
    setBusy(true);
    try {
      show(await getStocktake(opened.id), nextStep);
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
    }
  };

  const handlePost = async (uncounted: UncountedAction) => {
    if (!opened) {
      return;
    }
    setBusy(true);
    try {
      show(await postStocktake(opened.id, uncounted), DONE_STEP);
      postModal.close();
      notifySuccess(i18n.t('stocktakes.posted', { id: opened.id }));
      reloadLists();
    } catch (error) {
      notifyError(error);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!opened) {
      return;
    }
    const confirmed = await confirmAction({
      title: t('stocktakes.deleteTitle'),
      message: t('stocktakes.deleteMessage'),
      confirmLabel: t('stocktakes.delete'),
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteStocktake(opened.id);
      notifySuccess(i18n.t('stocktakes.deleted'));
      closeStocktake();
    } catch (error) {
      notifyError(error);
    }
  };

  if (opened) {
    const inProgress = opened.status === 'IN_PROGRESS';

    return (
      <Stack>
        <Group justify="space-between">
          <Group gap="sm">
            <Button variant="subtle" leftSection={<IconArrowLeft size={18} />} onClick={closeStocktake}>
              {t('stocktakes.backToList')}
            </Button>
            <Title order={2}>{t('stocktakes.heading', { id: opened.id })}</Title>
            <Badge color={stocktakeStatusColor(opened.status)} variant="light" size="lg">
              {stocktakeStatusLabel(opened.status, language)}
            </Badge>
            <Text c="dimmed">{stocktakeScopeLabel(opened, language)}</Text>
          </Group>
          {inProgress && step === COUNT_STEP && (
            <Group gap="sm">
              <Button variant="subtle" color="red" onClick={handleDelete} disabled={busy}>
                {t('stocktakes.delete')}
              </Button>
              <Button rightSection={<IconArrowRight size={18} />} onClick={() => goToStep(REVIEW_STEP)} loading={busy}>
                {t('stocktakes.nextReview')}
              </Button>
            </Group>
          )}
          {inProgress && step === REVIEW_STEP && (
            <Group gap="sm">
              <Button variant="default" leftSection={<IconArrowLeft size={18} />} onClick={() => goToStep(COUNT_STEP)}>
                {t('stocktakes.backToCounting')}
              </Button>
              <Button color="green" leftSection={<IconCircleCheck size={18} />} onClick={postModal.open}>
                {t('stocktakes.post')}
              </Button>
            </Group>
          )}
        </Group>

        <Stepper active={step} onStepClick={inProgress ? goToStep : undefined} size="sm">
          <Stepper.Step
            label={t('stocktakes.stepCount')}
            description={t('stocktakes.stepCountHint')}
            allowStepSelect={inProgress}
          />
          <Stepper.Step
            label={t('stocktakes.stepReview')}
            description={t('stocktakes.stepReviewHint')}
            allowStepSelect={inProgress}
          />
          <Stepper.Step
            label={t('stocktakes.stepDone')}
            description={t('stocktakes.stepDoneHint')}
            allowStepSelect={false}
          />
        </Stepper>

        <Paper withBorder p="md" radius="md">
          {step === COUNT_STEP && (
            <StocktakeCountPanel
              items={opened.items}
              lastCounted={lastCounted}
              onScan={handleScan}
              search={search}
              onSearchChange={setSearch}
              searchResults={search.trim() ? (found.data?.items ?? []) : []}
              searchLoading={found.loading}
              onPick={handlePick}
              onSetCount={handleSetCount}
              onRemoveLine={handleRemoveLine}
            />
          )}
          {step !== COUNT_STEP && (
            <Stack>
              {step === REVIEW_STEP && (
                <Alert variant="light" color="blue" title={t('stocktakes.reviewTitle')}>
                  {t('stocktakes.reviewText')}
                </Alert>
              )}
              {step === DONE_STEP && opened.postedAt && (
                <Alert variant="light" color="green" title={t('stocktakes.doneTitle')}>
                  {t('stocktakes.doneText', { date: formatDateTime(opened.postedAt) })}
                </Alert>
              )}
              <StocktakeSummary items={opened.items} />
              <StocktakeReviewTable items={opened.items} />
            </Stack>
          )}
        </Paper>

        <StocktakePostDialog
          opened={postOpened}
          uncountedLines={reviewTotals(opened.items).uncountedLines}
          busy={busy}
          onClose={postModal.close}
          onPost={handlePost}
        />
      </Stack>
    );
  }

  const activeStocktake = active.data?.items[0] ?? null;
  const brandNames = (filterOptions.data?.brands ?? []).map((option) => option.value);
  const categoryNames = (filterOptions.data?.categories ?? []).map((option) => option.value);

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>{t('stocktakes.title')}</Title>
        <Group gap="sm" wrap="nowrap" w={{ base: '100%', sm: 'auto' }}>
          <Select
            flex={1}
            w={{ sm: 180 }}
            aria-label={t('stocktakes.statusLabel')}
            placeholder={t('stocktakes.allStocktakes')}
            data={stocktakeStatusOptions(language)}
            value={status}
            onChange={handleStatusChange}
            clearable
          />
          <Button
            style={{ flexShrink: 0 }}
            leftSection={<IconPlus size={18} />}
            onClick={startModal.open}
            disabled={activeStocktake !== null}
          >
            {t('stocktakes.start')}
          </Button>
        </Group>
      </Group>

      {activeStocktake && (
        <Alert variant="light" color="orange" title={t('stocktakes.stillInProgress', { id: activeStocktake.id })}>
          <Group justify="space-between">
            <Text size="sm">
              {t('stocktakes.progress', {
                scope: stocktakeScopeLabel(activeStocktake, language),
                counted: activeStocktake.countedCount,
                total: activeStocktake.itemCount,
              })}
            </Text>
            <Button leftSection={<IconPlayerPlay size={18} />} onClick={() => handleOpen(activeStocktake)}>
              {t('stocktakes.continue')}
            </Button>
          </Group>
        </Alert>
      )}

      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={list.loading} overlayProps={{ blur: 1 }} />
        {list.data && (
          <Stack>
            <StocktakesTable stocktakes={list.data.items} onOpen={handleOpen} />
            <TablePager
              page={page}
              pageSize={pageSize}
              total={list.data.total}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
            />
          </Stack>
        )}
      </Paper>

      <Modal opened={startOpened} onClose={startModal.close} title={t('stocktakes.newTitle')} size="lg">
        <StocktakeStartForm brands={brandNames} categories={categoryNames} onSubmit={handleStart} busy={busy} />
      </Modal>
    </Stack>
  );
};
