import { cleanup, screen } from '@testing-library/react';
import type { Language } from '@crm/shared';
import type { ComponentProps } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { render } from '../test/render';
import { QuestionForm } from './QuestionForm';

const readyLabels = ['Що замовити?', 'Що погано продається?', 'Як пройшов тиждень?'];
const englishLabels = ['What to order?', 'What sells poorly?', 'How did the week go?'];

const renderForm = (overrides: Partial<ComponentProps<typeof QuestionForm>> = {}, language: Language = 'uk') => {
  const props = {
    text: '',
    busy: false,
    onTextChange: vi.fn(),
    onAsk: vi.fn(),
    onReady: vi.fn(),
    onReset: vi.fn(),
    ...overrides,
  };
  render(<QuestionForm {...props} />, { language });
  return props;
};

describe('QuestionForm', () => {
  it('shows the controlled text', () => {
    renderForm({ text: 'Скільки продали?' });

    expect(screen.getByRole('textbox')).toHaveValue('Скільки продали?');
  });

  it('reports typed text through onTextChange', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByRole('textbox'), 'a');

    expect(props.onTextChange).toHaveBeenCalledWith('a');
  });

  it('AC-21: disables «Запитати» when the field is empty', () => {
    renderForm({ text: '' });

    expect(screen.getByRole('button', { name: 'Запитати' })).toBeDisabled();
  });

  it('AC-21: disables «Запитати» when the field has only spaces', () => {
    renderForm({ text: '   \n ' });

    expect(screen.getByRole('button', { name: 'Запитати' })).toBeDisabled();
  });

  it('AC-21: limits the field to 500 characters', () => {
    renderForm();

    expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '500');
  });

  it('calls onAsk when «Запитати» is clicked with text', async () => {
    const props = renderForm({ text: 'Скільки продали?' });

    await userEvent.click(screen.getByRole('button', { name: 'Запитати' }));

    expect(props.onAsk).toHaveBeenCalledTimes(1);
  });

  it('shows the three ready buttons and reports the clicked one by its id', async () => {
    const props = renderForm();

    for (const label of readyLabels) {
      expect(screen.getByRole('button', { name: label })).toBeEnabled();
    }
    await userEvent.click(screen.getByRole('button', { name: 'Що погано продається?' }));

    expect(props.onReady).toHaveBeenCalledWith('slow');
  });

  it('calls onReset when «Почати спочатку» is clicked', async () => {
    const props = renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Почати спочатку' }));

    expect(props.onReset).toHaveBeenCalledTimes(1);
  });

  it('AC-22: disables the field, «Запитати», «Почати спочатку» and the ready buttons while busy', () => {
    renderForm({ text: 'Скільки продали?', busy: true });

    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Запитати' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Почати спочатку' })).toBeDisabled();
    for (const label of readyLabels) {
      expect(screen.getByRole('button', { name: label })).toBeDisabled();
    }
  });

  it('calls onAsk on Enter when there is text', async () => {
    const props = renderForm({ text: 'Скільки продали?' });

    await userEvent.type(screen.getByRole('textbox'), '{Enter}');

    expect(props.onAsk).toHaveBeenCalledTimes(1);
  });

  it('does not call onAsk on Shift+Enter', async () => {
    const props = renderForm({ text: 'Скільки продали?' });

    await userEvent.type(screen.getByRole('textbox'), '{Shift>}{Enter}{/Shift}');

    expect(props.onAsk).not.toHaveBeenCalled();
  });

  it('does not call onAsk on Enter when the field is empty or has only spaces', async () => {
    const empty = renderForm({ text: '' });
    await userEvent.type(screen.getByRole('textbox'), '{Enter}');
    expect(empty.onAsk).not.toHaveBeenCalled();

    const spaces = renderForm({ text: '   ' });
    await userEvent.type(screen.getAllByRole('textbox')[1], '{Enter}');
    expect(spaces.onAsk).not.toHaveBeenCalled();
  });

  it('does not call onAsk on Enter while busy', async () => {
    const props = renderForm({ text: 'Скільки продали?', busy: true });

    await userEvent.type(screen.getByRole('textbox'), '{Enter}');

    expect(props.onAsk).not.toHaveBeenCalled();
  });

  describe('English (AC-25)', () => {
    it('AC-25: shows the English ready buttons, placeholder, field label and buttons', () => {
      renderForm({}, 'en');

      for (const label of englishLabels) {
        expect(screen.getByRole('button', { name: label })).toBeEnabled();
      }
      const field = screen.getByRole('textbox', { name: 'Question' });
      expect(field).toHaveAttribute('placeholder', 'Ask about sales, stock or orders');
      expect(screen.getByRole('button', { name: 'Ask' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Start over' })).toBeInTheDocument();
    });

    it('AC-25: Ukrainian placeholder and field label as before', () => {
      renderForm({}, 'uk');

      const field = screen.getByRole('textbox', { name: 'Питання' });
      expect(field).toHaveAttribute('placeholder', 'Запитайте про продажі, залишки або замовлення');
    });

    it('AC-25: ready buttons report ids, not labels, in both languages', async () => {
      const ids = ['order', 'slow', 'week'];
      for (const [language, labels] of [
        ['en', englishLabels],
        ['uk', readyLabels],
      ] as const) {
        const onReady = vi.fn();
        renderForm({ onReady }, language);
        for (const label of labels) {
          await userEvent.click(screen.getByRole('button', { name: label }));
        }
        expect(onReady.mock.calls.map((call) => call[0])).toEqual(ids);
        cleanup();
      }
    });

    it('AC-25: disables English buttons while busy', () => {
      renderForm({ text: 'x', busy: true }, 'en');

      expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Start over' })).toBeDisabled();
    });
  });
});
