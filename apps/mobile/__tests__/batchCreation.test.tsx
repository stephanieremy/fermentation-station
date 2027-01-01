import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import Home from '../src/app';
import { NotebookContext } from '../src/storage/NotebookProvider';
import type { Notebook } from '../src/storage/openNotebook';
import { messages } from '../src/ui/messages';

jest.mock('@react-native-community/datetimepicker', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native');
  return function MockDateTimePicker(props: { testID: 'startedAt' | 'reminderDate' | 'reminderTime'; value: Date; onChange: (event: { type: 'set' | 'dismissed' }, date?: Date) => void; onDismiss: () => void }) {
    const values = { startedAt: new Date(2026, 11, 5, 12), reminderDate: new Date(2026, 11, 4, 12), reminderTime: new Date(2026, 11, 1, 18, 30) };
    return <><ReactNative.Button title={`Confirmer ${props.testID}`} onPress={() => props.onChange({ type: 'set' }, values[props.testID])} /><ReactNative.Button title={`dismissed event ${props.testID}`} onPress={() => props.onChange({ type: 'dismissed' }, props.value)} /><ReactNative.Button title={`onDismiss ${props.testID}`} onPress={props.onDismiss} /></>;
  };
});

const profile = { id: 'local', createdAt: '2026-12-01T10:00:00.000Z', timeZone: 'Europe/Paris' };
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

async function renderNewBatchForm() {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 1, 10, 0));
  const createBatch = jest.fn(async () => 'batch');
  const notebook = { profile, createBatch, listBatches: async () => [], getBatchSnapshot: async () => null, close: async () => {} } satisfies Notebook;
  await render(<NotebookContext.Provider value={notebook}><Home /></NotebookContext.Provider>);
  await fireEvent.press(screen.getByRole('radio', { name: 'Kombucha' }));
  await fireEvent.changeText(screen.getByLabelText(messages.name), 'Kombucha gingembre');
  return createBatch;
}

async function dismissEmptyReminder(field: 'reminderDate' | 'reminderTime', callback: 'onDismiss' | 'dismissed event') {
  const createBatch = await renderNewBatchForm();
  const label = field === 'reminderDate' ? 'Date: Choisir' : 'Heure: Choisir';
  await fireEvent.press(screen.getByRole('button', { name: label }));
  await fireEvent.press(screen.getByRole('button', { name: `${callback} ${field}` }));
  expect(screen.getByRole('button', { name: 'Date: Choisir' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Heure: Choisir' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: messages.save }));
  expect(await screen.findByText(messages.created)).toBeTruthy();
  expect(createBatch).toHaveBeenCalledWith(expect.objectContaining({ checkAt: undefined }));
}

test('onDismiss keeps an initially empty reminder date empty and allows saving', async () => {
  await dismissEmptyReminder('reminderDate', 'onDismiss');
});

test('a dismissed date event carrying a value keeps an initially empty date empty', async () => {
  await dismissEmptyReminder('reminderDate', 'dismissed event');
});

test('onDismiss keeps an initially empty reminder time empty and allows saving', async () => {
  await dismissEmptyReminder('reminderTime', 'onDismiss');
});

test('a dismissed time event carrying a value keeps an initially empty time empty', async () => {
  await dismissEmptyReminder('reminderTime', 'dismissed event');
});
test('changing the start date leaves the reminder empty and saves the corrected start', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 1, 10, 0));
  const createBatch = jest.fn(async () => 'batch');
  const notebook = { profile, createBatch, listBatches: async () => [], getBatchSnapshot: async () => null, close: async () => {} } satisfies Notebook;
  await render(<NotebookContext.Provider value={notebook}><Home /></NotebookContext.Provider>);
  await fireEvent.press(screen.getByRole('radio', { name: 'Kombucha' }));
  await fireEvent.changeText(screen.getByLabelText(messages.name), 'Kombucha gingembre');
  await fireEvent.press(screen.getByRole('button', { name: /Démarré le/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer startedAt' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Démarré le:/ }).props.accessibilityLabel).toMatch(/5 déc/));
  expect(screen.getByRole('button', { name: 'Date: Choisir' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Heure: Choisir' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: messages.save }));
  expect(createBatch).toHaveBeenCalledWith(expect.objectContaining({
    startedAt: new Date(2026, 11, 5, 10, 0),
    checkAt: undefined,
  }));
});

test('preserves a reminder while editing the start date after the reminder', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 1, 10, 0));
  const createBatch = jest.fn(async () => 'batch');
  const notebook = { profile, createBatch, listBatches: async () => [], getBatchSnapshot: async () => null, close: async () => {} } satisfies Notebook;
  await render(<NotebookContext.Provider value={notebook}><Home /></NotebookContext.Provider>);
  await fireEvent.press(screen.getByRole('radio', { name: 'Kombucha' }));
  await fireEvent.changeText(screen.getByLabelText(messages.name), 'Kombucha citron');

  await fireEvent.press(screen.getByRole('button', { name: 'Date: Choisir' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer reminderDate' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Date: 4 déc/ })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'Heure: Choisir' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirmer reminderTime' })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer reminderTime' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Heure: 18:30' })).toBeTruthy());

  await fireEvent.press(screen.getByRole('button', { name: /Date: 4 déc/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'dismissed event reminderDate' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Date: 4 déc/ })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: /Heure:/ }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'dismissed event reminderTime' })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'dismissed event reminderTime' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Heure: 18:30' })).toBeTruthy());
  expect(screen.getByRole('button', { name: /Date: 4 déc/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Heure: 18:30' })).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: /Démarré le/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer startedAt' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Démarré le: 5 déc/ })).toBeTruthy());

  await fireEvent.press(screen.getByRole('button', { name: messages.removeReminder }));
  expect(screen.getByRole('button', { name: /Démarré le: 5 déc/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Date: Choisir' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Heure: Choisir' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Date: Choisir' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer reminderDate' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Date: 4 déc/ })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'Heure: Choisir' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirmer reminderTime' })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer reminderTime' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Heure: 18:30' })).toBeTruthy());
  expect(screen.getByRole('button', { name: /Démarré le: 5 déc/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Date: 4 déc/ })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: messages.save }));
  expect(createBatch).toHaveBeenCalledWith(expect.objectContaining({
    startedAt: new Date(2026, 11, 5, 10, 0),
    checkAt: new Date(2026, 11, 4, 18, 30),
  }));
});

test('saves the original reminder unchanged after editing only the batch start date', async () => {
  const createBatch = await renderNewBatchForm();

  await fireEvent.press(screen.getByRole('button', { name: 'Date: Choisir' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer reminderDate' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Date: 4 déc. 2026' })).toBeTruthy());
  await fireEvent.press(screen.getByRole('button', { name: 'Heure: Choisir' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer reminderTime' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Heure: 18:30' })).toBeTruthy());

  await fireEvent.press(screen.getByRole('button', { name: /Démarré le/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmer startedAt' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Démarré le: 5 déc/ })).toBeTruthy());
  expect(screen.getByRole('button', { name: 'Date: 4 déc. 2026' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Heure: 18:30' })).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: messages.save }));
  expect(createBatch).toHaveBeenCalledWith(expect.objectContaining({
    startedAt: new Date(2026, 11, 5, 10, 0),
    checkAt: new Date(2026, 11, 4, 18, 30),
  }));
});
