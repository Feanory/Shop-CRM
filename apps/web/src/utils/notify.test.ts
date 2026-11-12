import { notifications } from '@mantine/notifications';
import { describe, expect, it, vi } from 'vitest';
import { notifyError, notifySuccess } from './notify';

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

describe('notify', () => {
  it('notifySuccess shows a green notification', () => {
    notifySuccess('Чек №1');

    expect(notifications.show).toHaveBeenCalledWith({ color: 'green', title: 'Готово', message: 'Чек №1' });
  });

  it('notifyError shows a red notification with the error text', () => {
    notifyError(new Error('Not enough stock'));

    expect(notifications.show).toHaveBeenCalledWith({
      color: 'red',
      title: 'Помилка',
      message: 'Not enough stock',
    });
  });
});
