import { MantineProvider } from '@mantine/core';
import { render as testingLibraryRender } from '@testing-library/react';
import type { ReactNode } from 'react';
import { theme } from '../theme';

/**
 * Renders a component inside MantineProvider, like main.tsx does.
 * Use this instead of `render` from '@testing-library/react' in every component test.
 */
export const render = (ui: ReactNode) =>
  testingLibraryRender(ui, {
    wrapper: ({ children }) => (
      <MantineProvider theme={theme} env="test">
        {children}
      </MantineProvider>
    ),
  });
