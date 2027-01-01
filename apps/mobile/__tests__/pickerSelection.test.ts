import { shouldCommitPickerSelection } from '../src/ui/pickerSelection';

describe.each(['date', 'time'] as const)('%s picker dismissal', (mode) => {
  test('does not commit the native value returned while dismissing', () => {
    expect(shouldCommitPickerSelection('dismissed')).toBe(false);
  });

  test('commits only an explicit confirmation', () => {
    expect(shouldCommitPickerSelection('set')).toBe(true);
  });
});
