import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Message } from './Message';

describe('Message', () => {
  it('shows the text', () => {
    render(<Message text="Збережено" />);

    expect(screen.getByText('Збережено')).toBeInTheDocument();
  });

  it('renders nothing without text', () => {
    const { container } = render(<Message text={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
