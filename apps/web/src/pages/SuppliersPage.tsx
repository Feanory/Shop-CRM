import type { Supplier } from '@crm/shared';
import { Button, Group, LoadingOverlay, Modal, Paper, Stack, Switch, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useCurrentUser } from '../auth/CurrentUserContext';
import { createSupplier, getSuppliers, updateSupplier } from '../api/suppliers';
import { SupplierForm } from '../components/SupplierForm';
import { SuppliersTable } from '../components/SuppliersTable';
import { useLoad } from '../hooks/useLoad';
import type { NewSupplier } from '../types/supplier';
import { confirmAction } from '../utils/confirm';
import { notifyError, notifySuccess } from '../utils/notify';
import { supplierToFormValues } from '../utils/supplierForm';

/** Suppliers: list, create, edit, archive. */
export const SuppliersPage = () => {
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
      notifySuccess(`Постачальника «${supplier.name}» додано`);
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
      notifySuccess('Зміни збережено');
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
        title: 'Перенести в архів?',
        message: `«${selected.name}» зникне зі списку вибору в накладних. Старі накладні збережуться.`,
        confirmLabel: 'В архів',
        danger: true,
      });
      if (!confirmed) {
        return;
      }
    }
    try {
      await updateSupplier(selected.id, { isActive: !archive });
      notifySuccess(archive ? 'Постачальника перенесено в архів' : 'Постачальника повернуто з архіву');
      setSelected(null);
      reloadList();
    } catch (error) {
      notifyError(error);
    }
  };

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Постачальники</Title>
        <Group>
          <Switch
            label="Показати архівні"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.currentTarget.checked)}
          />
          {canEdit && (
            <Button leftSection={<IconPlus size={18} />} onClick={createModal.open}>
              Новий постачальник
            </Button>
          )}
        </Group>
      </Group>

      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={list.loading} overlayProps={{ blur: 1 }} />
        {list.data && <SuppliersTable suppliers={list.data} onOpen={setSelected} canEdit={canEdit} />}
      </Paper>

      <Modal opened={canEdit && createOpened} onClose={createModal.close} title="Новий постачальник" size="lg">
        <SupplierForm onSubmit={handleCreate} />
      </Modal>

      <Modal opened={canEdit && selected !== null} onClose={() => setSelected(null)} title={selected?.name} size="lg">
        {selected && (
          <Stack>
            <SupplierForm
              onSubmit={handleSave}
              initialValues={supplierToFormValues(selected)}
              submitLabel="Зберегти зміни"
            />
            <Group>
              <Button variant="subtle" color={selected.isActive ? 'red' : undefined} onClick={handleArchiveToggle}>
                {selected.isActive ? 'В архів' : 'Повернути з архіву'}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
};
