import { MantineProvider } from '@mantine/core';
import { modals } from '@mantine/modals';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import { LocalizedModalsProvider } from './LocalizedModalsProvider';

const openConfirm = () => {
  act(() => {
    modals.openConfirmModal({ title: 'Delete?' });
  });
};

describe('LocalizedModalsProvider', () => {
  it('follows a language change without a reload', async () => {
    render(
      <MantineProvider env="test">
        <LocalizedModalsProvider>page</LocalizedModalsProvider>
      </MantineProvider>,
    );

    openConfirm();
    expect(await screen.findByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByRole('button', { name: 'Підтвердити' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скасувати' })).toBeInTheDocument();
  });
});
