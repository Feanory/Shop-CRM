import { notifications } from '@mantine/notifications';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/request';
import { i18n } from '../i18n';
import { notifyError, notifySuccess, notifyWarning } from './notify';

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

describe('notify', () => {
  it('notifySuccess shows a green notification titled "Done"', () => {
    notifySuccess('Чек №1');

    expect(notifications.show).toHaveBeenCalledWith({ color: 'green', title: 'Done', message: 'Чек №1' });
  });

  it('notifyError shows a red notification titled "Error" with the error text', () => {
    notifyError(new Error('Not enough stock'));

    expect(notifications.show).toHaveBeenCalledWith({
      color: 'red',
      title: 'Error',
      message: 'Not enough stock',
    });
  });

  it('notifyWarning shows a yellow notification titled "Warning" that stays 15 s', () => {
    notifyWarning('Суми не збігаються');

    expect(notifications.show).toHaveBeenCalledWith({
      color: 'yellow',
      title: 'Warning',
      message: 'Суми не збігаються',
      autoClose: 15_000,
    });
  });

  it('titles are Ukrainian when the language is Ukrainian', async () => {
    await i18n.changeLanguage('uk');

    notifySuccess('ok');
    notifyError(new Error('bad'));
    notifyWarning('careful');

    expect(notifications.show).toHaveBeenCalledWith({ color: 'green', title: 'Готово', message: 'ok' });
    expect(notifications.show).toHaveBeenCalledWith({ color: 'red', title: 'Помилка', message: 'bad' });
    expect(notifications.show).toHaveBeenCalledWith({
      color: 'yellow',
      title: 'Увага',
      message: 'careful',
      autoClose: 15_000,
    });
  });

  it('AC-14: notifyError translates a coded ApiError in the current language', async () => {
    const error = Object.assign(new ApiError('Sale #999 not found', 404), {
      code: 'SALE_NOT_FOUND',
      params: { id: 999 },
    });

    notifyError(error);
    expect(notifications.show).toHaveBeenLastCalledWith({
      color: 'red',
      title: 'Error',
      message: 'Sale #999 not found. Check the number',
    });

    await i18n.changeLanguage('uk');
    notifyError(error);
    expect(notifications.show).toHaveBeenLastCalledWith({
      color: 'red',
      title: 'Помилка',
      message: 'Чек №999 не знайдено. Перевірте номер',
    });
  });

  it('AC-18: notifyError shows the no-connection text', async () => {
    const error = Object.assign(new ApiError('Failed to fetch', 0), { code: 'NO_CONNECTION' });

    notifyError(error);
    expect(notifications.show).toHaveBeenLastCalledWith({
      color: 'red',
      title: 'Error',
      message: 'No connection to the server. Check the internet and try again',
    });

    await i18n.changeLanguage('uk');
    notifyError(error);
    expect(notifications.show).toHaveBeenLastCalledWith({
      color: 'red',
      title: 'Помилка',
      message: "Немає зв'язку з сервером. Перевірте інтернет і спробуйте ще раз",
    });
  });
});
