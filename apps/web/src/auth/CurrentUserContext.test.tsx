import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CurrentUser } from '@crm/shared';
import { CurrentUserProvider, useCurrentUser } from './CurrentUserContext';

const owner: CurrentUser = { id: 1, name: 'Олена', login: 'olena', role: 'OWNER' };

const Probe = () => {
  const user = useCurrentUser();
  return (
    <p>
      {user.name}/{user.role}
    </p>
  );
};

describe('CurrentUserContext', () => {
  it('AC-1: useCurrentUser returns the user given to the provider', () => {
    render(
      <CurrentUserProvider user={owner}>
        <Probe />
      </CurrentUserProvider>,
    );

    expect(screen.getByText('Олена/OWNER')).toBeInTheDocument();
  });

  it('throws a clear error when used outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<Probe />)).toThrow(/CurrentUserProvider/);

    spy.mockRestore();
  });
});
