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

export const FERMENT_TEMPLATES = {
  kombucha: { name: 'Kombucha', initialStage: 'first-fermentation' },
  vegetables: { name: 'Légumes fermentés', initialStage: 'fermentation' },
  sourdough: { name: 'Levain', initialStage: 'room-temperature' },
  kefir: { name: 'Kéfir', initialStage: 'fermentation' },
} as const;

export type FermentType = keyof typeof FERMENT_TEMPLATES;

export function withLocalCalendarDate(current: Date, selected: Date): Date {
  if (Number.isNaN(current.getTime()) || Number.isNaN(selected.getTime())) {
    throw new Error('date.invalid');
  }
  const next = new Date(current);
  next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
  return next;
}

export interface BatchDraft {
  readonly id: string;
  readonly name: string;
  readonly type: FermentType;
  readonly startedAt: string;
  readonly timeZone: string;
  readonly templateSnapshot: {
    readonly name: string;
    readonly version: 1;
    readonly stages: readonly { readonly key: string; readonly name: string }[];
  };
}

export function createBatchDraft(input: {
  name: string;
  type: string;
  startedAt: Date;
  runtime: Runtime;
}): BatchDraft {
  const name = input.name.trim();
  if (!name) throw new Error('batch.name.required');
  if (!(input.type in FERMENT_TEMPLATES)) throw new Error('batch.template.invalid');
  if (Number.isNaN(input.startedAt.getTime())) throw new Error('batch.start.invalid');
  const type = input.type as FermentType;
  const template = FERMENT_TEMPLATES[type];
  return {
    id: input.runtime.newId(),
    name,
    type,
    startedAt: input.startedAt.toISOString(),
    timeZone: input.runtime.timeZone(),
    templateSnapshot: {
      name: template.name,
      version: 1,
      stages: [{ key: template.initialStage, name: template.name }],
    },
  };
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
