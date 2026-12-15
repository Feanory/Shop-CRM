import type { OrderList } from '@crm/shared';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, apiErrorFromInfo } from '../api/request';
import { i18n } from '../i18n';
import { render } from '../test/render';
import type { ConversationItem } from '../types/questions';
import { QuestionTurns } from './QuestionTurns';

const orderList: OrderList = {
  days: 14,
  brand: null,
  items: [
    {
      productId: 1,
      sku: 'KL-101',
      name: 'Мус для волосся',
      brand: 'Kallos',
      stock: 4,
      sold: 30,
      order: 10,
      sum: '1200.00',
    },
  ],
  total: '1200.00',
};

const item = (overrides: Partial<ConversationItem>): ConversationItem => ({
  question: 'Питання',
  answer: 'Відповідь',
  orderList: null,
  error: null,
  loading: false,
  ...overrides,
});

const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('QuestionTurns', () => {
  it('renders no turns for an empty conversation', () => {
    const { container } = render(<QuestionTurns items={[]} onCopy={vi.fn()} />);

    expect(container.querySelector('.mantine-Text-root')).toBeNull();
    expect(container.querySelector('.mantine-Loader-root')).toBeNull();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('AC-18: shows the question and the answer text', () => {
    render(<QuestionTurns items={[item({ question: 'Як справи?', answer: 'Все добре' })]} onCopy={vi.fn()} />);

    expect(screen.getByText('Як справи?')).toBeInTheDocument();
    expect(screen.getByText('Все добре')).toBeInTheDocument();
  });

  it('AC-18: keeps paragraphs of the answer', () => {
    render(<QuestionTurns items={[item({ answer: 'Перший абзац\n\nДругий абзац' })]} onCopy={vi.fn()} />);

    const text = screen.getByText(/Перший абзац/);

    expect(text.textContent).toBe('Перший абзац\n\nДругий абзац');
    expect(text).toHaveStyle({ whiteSpace: 'pre-wrap' });
  });

  it('AC-18: shows HTML in the answer as plain characters', () => {
    const { container } = render(
      <QuestionTurns items={[item({ answer: '<b>Жирно</b> <script>alert(1)</script>' })]} onCopy={vi.fn()} />,
    );

    expect(screen.getByText('<b>Жирно</b> <script>alert(1)</script>')).toBeInTheDocument();
    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
  });

  it('shows HTML in the question as plain characters', () => {
    const { container } = render(<QuestionTurns items={[item({ question: '<i>Що?</i>' })]} onCopy={vi.fn()} />);

    expect(screen.getByText('<i>Що?</i>')).toBeInTheDocument();
    expect(container.querySelector('i')).toBeNull();
  });

  it('shows the items oldest first', () => {
    render(
      <QuestionTurns
        items={[item({ question: 'Перше', answer: 'А1' }), item({ question: 'Друге', answer: 'А2' })]}
        onCopy={vi.fn()}
      />,
    );

    expect(follows(screen.getByText('Перше'), screen.getByText('Друге'))).toBe(true);
  });

  it('shows the order table between the question and the answer', () => {
    render(
      <QuestionTurns items={[item({ question: 'Що замовити?', answer: 'Замовте мус', orderList })]} onCopy={vi.fn()} />,
    );

    const table = screen.getByRole('table');

    expect(screen.getByText('Мус для волосся')).toBeInTheDocument();
    expect(follows(screen.getByText('Що замовити?'), table)).toBe(true);
    expect(follows(table, screen.getByText('Замовте мус'))).toBe(true);
  });

  it('has no table when the item has no order list', () => {
    render(<QuestionTurns items={[item({})]} onCopy={vi.fn()} />);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('passes the list of the item to onCopy', async () => {
    const onCopy = vi.fn();
    render(<QuestionTurns items={[item({ orderList })]} onCopy={onCopy} />);

    await userEvent.click(screen.getByRole('button', { name: 'Скопіювати' }));

    expect(onCopy).toHaveBeenCalledWith(orderList);
  });

  it('AC-22: shows the question and a loader while the item is loading', () => {
    const { container } = render(
      <QuestionTurns items={[item({ question: 'Чекаємо', answer: null, loading: true })]} onCopy={vi.fn()} />,
    );

    expect(screen.getByText('Чекаємо')).toBeInTheDocument();
    expect(container.querySelector('.mantine-Loader-root')).toBeInTheDocument();
  });

  it('shows no loader once the answer has arrived', () => {
    const { container } = render(<QuestionTurns items={[item({})]} onCopy={vi.fn()} />);

    expect(container.querySelector('.mantine-Loader-root')).not.toBeInTheDocument();
  });

  it('AC-16: shows the error in red under the table', () => {
    render(
      <QuestionTurns
        items={[item({ answer: null, error: new Error('AI не налаштований'), orderList })]}
        onCopy={vi.fn()}
      />,
    );

    const error = screen.getByText('AI не налаштований');

    expect(follows(screen.getByRole('table'), error)).toBe(true);
    expect(error.getAttribute('style') ?? '').toMatch(/red/);
  });

  describe('texts and errors (AC-25)', () => {
    const aiDown = () => apiErrorFromInfo({ code: 'AI_UNAVAILABLE', message: 'AI is not answering now. Try again' });

    it('AC-25: the waiting label is "Waiting for the answer" in English and the old text in Ukrainian', () => {
      const items = [item({ answer: null, loading: true })];
      const english = render(<QuestionTurns items={items} onCopy={vi.fn()} />, { language: 'en' });
      expect(screen.getByLabelText('Waiting for the answer')).toBeInTheDocument();
      english.unmount();

      render(<QuestionTurns items={items} onCopy={vi.fn()} />, { language: 'uk' });
      expect(screen.getByLabelText('Чекаємо відповідь')).toBeInTheDocument();
    });

    it('AC-25: a coded error is shown in the UI language', () => {
      render(<QuestionTurns items={[item({ answer: null, error: aiDown(), orderList })]} onCopy={vi.fn()} />, {
        language: 'uk',
      });

      expect(screen.getByText('AI зараз не відповідає. Спробуйте ще раз')).toBeInTheDocument();
    });

    it('AC-25: a shown error follows a later language switch', async () => {
      render(<QuestionTurns items={[item({ answer: null, error: aiDown(), orderList })]} onCopy={vi.fn()} />, {
        language: 'en',
      });
      expect(screen.getByText('AI is not answering now. Try again')).toBeInTheDocument();

      await act(async () => {
        await i18n.changeLanguage('uk');
      });

      expect(screen.getByText('AI зараз не відповідає. Спробуйте ще раз')).toBeInTheDocument();
      expect(screen.queryByText('AI is not answering now. Try again')).not.toBeInTheDocument();
    });

    it('AC-25: a plain Error shows its message, an unknown code shows the API message', () => {
      const unknown = new ApiError('Something new happened', 200);
      unknown.code = 'SOMETHING_NEW' as never;
      render(
        <QuestionTurns
          items={[
            item({ question: 'Q1', answer: null, error: new Error('Network down') }),
            item({ question: 'Q2', answer: null, error: unknown }),
          ]}
          onCopy={vi.fn()}
        />,
      );

      expect(screen.getByText('Network down')).toBeInTheDocument();
      expect(screen.getByText('Something new happened')).toBeInTheDocument();
    });
  });
});
