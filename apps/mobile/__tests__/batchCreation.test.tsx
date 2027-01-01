import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import Home from '../src/app';
import { NotebookContext } from '../src/storage/NotebookProvider';
import type { Notebook } from '../src/storage/openNotebook';
import { messages } from '../src/ui/messages';

jest.mock('@react-native-community/datetimepicker', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native');
  return function MockDateTimePicker(props: { testID: string; onChange: (event: { type: 'set' }, date?: Date) => void }) {
    return <ReactNative.Button title="Confirmer la date" onPress={() => props.onChange({ type: 'set' }, new Date(2026, 11, 3, 12, 0))} />;
  };
});

const profile = { id: 'local', createdAt: '2026-12-01T10:00:00.000Z', timeZone: 'Europe/Paris' };
test('changing the start date leaves the reminder empty and saves the corrected start', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 1, 10, 0));
  const createBatch = jest.fn(async () => 'batch');
  const notebook = { profile, createBatch, listBatches: async () => [], getBatchSnapshot: async () => null, close: async () => {} } satisfies Notebook;
  await render(<NotebookContext.Provider value={notebook}><Home /></NotebookContext.Provider>);
  await fireEvent.press(screen.getByRole('radio', { name: 'Kombucha' }));
  fireEvent.changeText(screen.getByLabelText(messages.name), 'Kombucha gingembre');
  await fireEvent.press(screen.getByRole('button', { name: /Démarré le/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer la date' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Démarré le:/ }).props.accessibilityLabel).toMatch(/3 déc/));
  expect(screen.getByRole('button', { name: 'Date: Choisir' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Heure: Choisir' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: messages.save }));
  expect(createBatch).toHaveBeenCalledWith(expect.objectContaining({
    startedAt: new Date(2026, 11, 3, 10, 0),
    checkAt: undefined,
  }));
});
