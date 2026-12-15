import type { Supplier } from '@crm/shared';
import { Button, Group, LoadingOverlay, Modal, Paper, Stack, Switch, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCurrentUser } from '../auth/CurrentUserContext';
import { createSupplier, getSuppliers, updateSupplier } from '../api/suppliers';
import { SupplierForm } from '../components/SupplierForm';
import { SuppliersTable } from '../components/SuppliersTable';
import { useLoad } from '../hooks/useLoad';
import { i18n } from '../i18n';
import type { NewSupplier } from '../types/supplier';
import { confirmAction } from '../utils/confirm';
import { notifyError, notifySuccess } from '../utils/notify';
import { supplierToFormValues } from '../utils/supplierForm';

/** Suppliers: list, create, edit, archive. */
export const SuppliersPage = () => {
  const { t } = useTranslation();
  const canEdit = useCurrentUser().role === 'OWNER';
  const [showArchived, setShowArchived] = useState(false);
  /** Bumped to reload the list after a change. */
  const [reloadKey, setReloadKey] = useState(0);
  const [createOpened, createModal] = useDisclosure(false);
  const [selected, setSelected] = useState<Supplier | null>(null);

  const list = useLoad(() => getSuppliers(showArchived ? 'all' : 'active'), [showArchived, reloadKey]);
  const reloadList = () => setReloadKey((key) => key + 1);

  const handleCreate = async (supplier: NewSupplier): Promise<boolean> => {
    try {
      await createSupplier(supplier);
      notifySuccess(i18n.t('suppliers.added', { name: supplier.name }));
      createModal.close();
      reloadList();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleSave = async (changes: NewSupplier): Promise<boolean> => {
    if (!selected) {
      return false;
    }
    try {
      await updateSupplier(selected.id, changes);
      notifySuccess(i18n.t('suppliers.saved'));
      setSelected(null);
      reloadList();
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  const handleArchiveToggle = async () => {
    if (!selected) {
      return;
    }
    const archive = selected.isActive;
    if (archive) {
      const confirmed = await confirmAction({
        title: t('suppliers.archiveTitle'),
        message: t('suppliers.archiveMessage', { name: selected.name }),
        confirmLabel: t('suppliers.archive'),
        danger: true,
      });
      if (!confirmed) {
        return;
      }
    }
    try {
      await updateSupplier(selected.id, { isActive: !archive });
      notifySuccess(archive ? i18n.t('suppliers.archived') : i18n.t('suppliers.restored'));
      setSelected(null);
      reloadList();
    } catch (error) {
      notifyError(error);
    }
  };

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>{t('suppliers.title')}</Title>
        <Group>
          <Switch
            label={t('suppliers.showArchived')}
            checked={showArchived}
            onChange={(event) => setShowArchived(event.currentTarget.checked)}
          />
          {canEdit && (
            <Button leftSection={<IconPlus size={18} />} onClick={createModal.open}>
              {t('suppliers.newSupplier')}
            </Button>
          )}
        </Group>
      </Group>

      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={list.loading} overlayProps={{ blur: 1 }} />
        {list.data && <SuppliersTable suppliers={list.data} onOpen={setSelected} canEdit={canEdit} />}
      </Paper>

      <Modal opened={canEdit && createOpened} onClose={createModal.close} title={t('suppliers.newSupplier')} size="lg">
        <SupplierForm onSubmit={handleCreate} />
      </Modal>

      <Modal opened={canEdit && selected !== null} onClose={() => setSelected(null)} title={selected?.name} size="lg">
        {selected && (
          <Stack>
            <SupplierForm
              onSubmit={handleSave}
              initialValues={supplierToFormValues(selected)}
              submitLabel={t('suppliers.saveChanges')}
            />
            <Group>
              <Button variant="subtle" color={selected.isActive ? 'red' : undefined} onClick={handleArchiveToggle}>
                {selected.isActive ? t('suppliers.archive') : t('suppliers.restore')}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
};
