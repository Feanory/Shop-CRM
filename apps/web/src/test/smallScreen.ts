import { vi } from 'vitest';

/** Makes media queries match, so components show their small-screen layout. Undone after each test. */
export const mockSmallScreen = () => {
  const { matchMedia } = window;
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ ...matchMedia(query), matches: true }));
};
