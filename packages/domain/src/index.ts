export interface Runtime {
  now(): Date;
  timeZone(): string;
  newId(): string;
}

export interface LocalProfile {
  readonly id: string;
  readonly createdAt: string;
  readonly timeZone: string;
}

export function createLocalProfile(runtime: Runtime): LocalProfile {
  const timeZone = runtime.timeZone();
  // Reject invalid zones before persisting a profile. Preserve the device's IANA name.
  new Intl.DateTimeFormat('fr-FR', { timeZone });
  return {
    id: runtime.newId(),
    createdAt: runtime.now().toISOString(),
    timeZone,
  };
}
