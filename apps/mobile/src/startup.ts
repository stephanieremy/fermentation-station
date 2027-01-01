import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync } from 'expo-sqlite';

import { openNotebook } from './storage/openNotebook';
import { locale } from './ui/messages';

export async function startNotebook() {
  const db = await openDatabaseAsync('fermentation-station.db', { useNewConnection: true });
  return openNotebook(db, {
    now: () => new Date(),
    timeZone: () => new Intl.DateTimeFormat(locale).resolvedOptions().timeZone,
    newId: randomUUID,
  });
}
