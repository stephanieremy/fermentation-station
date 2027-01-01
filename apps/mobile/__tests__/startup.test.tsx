import { fireEvent, render, screen } from '@testing-library/react-native';

import Home from '../src/app';
import { startNotebook } from '../src/startup';
import { NotebookProvider } from '../src/storage/NotebookProvider';
import type { Notebook } from '../src/storage/openNotebook';
import { messages } from '../src/ui/messages';

// The first native render also transforms lazy React Native modules on a cold Jest cache.
jest.setTimeout(30000);

jest.mock('../src/startup', () => ({ startNotebook: jest.fn() }));

test('gates home on startup, announces failure, and retries without restarting the app', async () => {
  const pending = Promise.withResolvers<Notebook>();
  const close = jest.fn(async () => {});
  jest
    .mocked(startNotebook)
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({
      profile: { id: 'local', createdAt: '2026-03-29T01:30:00.000Z', timeZone: 'Europe/Paris' },
      getBatchSnapshot: async () => null,
      createBatch: async () => 'batch',
      listBatches: async () => [],
      close,
    });

  await render(
    <NotebookProvider>
      <Home />
    </NotebookProvider>,
  );
  expect(screen.getByRole('progressbar', { name: messages.loading })).toBeTruthy();
  expect(screen.queryByText(messages.emptyTitle)).toBeNull();
  pending.reject(new Error('migration failed'));
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByText(messages.emptyTitle)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
  expect(await screen.findByText(messages.create)).toBeTruthy();
  expect(screen.getByRole('button', { name: messages.save })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(startNotebook).toHaveBeenCalledTimes(2);
  await screen.unmount();
  expect(close).toHaveBeenCalledTimes(1);
});

test('closes the connection if startup finishes after unmount', async () => {
  const pending = Promise.withResolvers<Notebook>();
  const close = jest.fn(async () => {});
  jest.mocked(startNotebook).mockReturnValueOnce(pending.promise);
  await render(
    <NotebookProvider>
      <Home />
    </NotebookProvider>,
  );
  await screen.unmount();
  pending.resolve({
    profile: { id: 'local', createdAt: '2026-03-29T01:30:00.000Z', timeZone: 'Europe/Paris' },
    getBatchSnapshot: async () => null,
    createBatch: async () => 'batch',
    listBatches: async () => [],
    close,
  });
  await pending.promise;
  expect(close).toHaveBeenCalledTimes(1);
});
