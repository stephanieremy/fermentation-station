export type PickerEventType = 'set' | 'dismissed' | 'neutralButtonPressed';

export function shouldCommitPickerSelection(eventType: PickerEventType): boolean {
  return eventType === 'set';
}
