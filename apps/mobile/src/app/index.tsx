import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { withLocalCalendarDate } from '@fermentation-station/domain';
import { useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NotebookContext } from '../storage/NotebookProvider';
import { locale, messages } from '../ui/messages';
import { colors, fonts } from '../ui/theme';
import { useNotebookFonts } from '../ui/useNotebookFonts';
import { shouldCommitPickerSelection } from '../ui/pickerSelection';

const types = [
  ['kombucha', 'Kombucha'],
  ['vegetables', 'Légumes fermentés'],
  ['sourdough', 'Levain'],
  ['kefir', 'Kéfir'],
] as const;
type Picker = 'startedAt' | 'reminderDate' | 'reminderTime' | null;

export default function Home() {
  const notebook = useContext(NotebookContext);
  const loaded = useNotebookFonts();
  const nameRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const dateRef = useRef<React.ElementRef<typeof View>>(null);
  const timeRef = useRef<React.ElementRef<typeof View>>(null);
  const activePicker = useRef<Exclude<Picker, null> | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<(typeof types)[number][0] | null>(null);
  const [startedAt, setStartedAt] = useState(() => new Date());
  const [reminderDate, setReminderDate] = useState<Date | null>(null);
  const [reminderTime, setReminderTime] = useState<Date | null>(null);
  const [picker, setPicker] = useState<Picker>(null);
  const [error, setError] = useState<'name' | 'type' | 'date' | 'time' | 'save' | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ id: string; type: string; name: string; checkAt?: Date } | null>(null);
  const [batches, setBatches] = useState<{ id: string; snapshot: string }[]>([]);

  const refresh = async () => {
    if (notebook) setBatches(await notebook.listBatches());
  };
  useEffect(() => {
    let active = true;
    if (notebook) void notebook.listBatches().then((items) => { if (active) setBatches(items); });
    return () => { active = false; };
  }, [notebook]);

  const openPicker = (field: Exclude<Picker, null>) => {
    Keyboard.dismiss();
    activePicker.current = field;
    setPicker(field);
  };
  const onPickerChange = (event: DateTimePickerEvent, value?: Date) => {
    const field = activePicker.current;
    activePicker.current = null;
    setPicker(null);
    if (!shouldCommitPickerSelection(event.type) || !value || !field) return;
    if (field === 'startedAt') {
      setStartedAt((current) => withLocalCalendarDate(current, value));
    } else if (field === 'reminderDate') {
      setReminderDate(value);
    } else {
      setReminderTime(value);
    }
  };
  const save = async () => {
    if (saving || !notebook) return;
    const trimmed = name.trim();
    if (!trimmed) { setError('name'); nameRef.current?.focus(); return; }
    if (!type) { setError('type'); return; }
    if (!!reminderDate !== !!reminderTime) {
      const missing = reminderDate ? 'time' : 'date';
      setError(missing);
      const target = findNodeHandle((missing === 'time' ? timeRef : dateRef).current);
      if (target) AccessibilityInfo.setAccessibilityFocus(target);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      let checkAt: Date | undefined;
      if (reminderDate && reminderTime) {
        checkAt = new Date(reminderDate);
        checkAt.setHours(reminderTime.getHours(), reminderTime.getMinutes(), 0, 0);
      }
      const id = await notebook.createBatch({ name: trimmed, type, startedAt, checkAt });
      setSaved({ id, type, name: trimmed, checkAt });
      setName(''); setType(null); setReminderDate(null); setReminderTime(null); setStartedAt(new Date());
      await refresh();
    } catch {
      setError('save');
    } finally { setSaving(false); }
  };

  const text = (value: string, style: object, extra?: object) => <Text accessibilityLanguage={locale} style={[style, loaded && extra]}>{value}</Text>;
  const displayDate = (date: Date | null) => date ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(date) : messages.choose;
  const displayTime = (date: Date | null) => date ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date) : messages.choose;

  return <SafeAreaView style={styles.screen}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {saved ? <>
        {text(messages.create, styles.title, styles.headingFont)}
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.success}>{text(messages.created, styles.body, styles.bodyFont)}</View>
        <View style={styles.card}>
          {text(saved.name, styles.subtitle, styles.headingFont)}
          {text(types.find(([key]) => key === saved.type)?.[1] ?? '', styles.body, styles.bodyFont)}
        </View>
        {saved.checkAt && <View style={styles.card}>{text(messages.firstCheck, styles.label, styles.labelFont)}{text(new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(saved.checkAt), styles.body, styles.bodyFont)}</View>}
        <Pressable accessibilityRole="button" onPress={() => setSaved(null)} style={styles.secondary}>{text(messages.batches, styles.action, styles.actionFont)}</Pressable>
      </> : <>
        {text(messages.create, styles.title, styles.headingFont)}
        <Field label={messages.type} loaded={loaded} error={error === 'type' ? messages.invalidTemplate : undefined}>
          <View style={styles.options}>{types.map(([key, label]) => <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: type === key }} onPress={() => { setType(key); setError(null); }} style={[styles.option, type === key && styles.optionSelected]}>{text(label, styles.body, styles.bodyFont)}</Pressable>)}</View>
        </Field>
        <Field label={messages.name} loaded={loaded} error={error === 'name' ? messages.invalidName : undefined}>
          <TextInput ref={nameRef} accessibilityLabel={messages.name} value={name} onChangeText={setName} placeholder={messages.namePlaceholder} placeholderTextColor={colors.muted} returnKeyType="done" onSubmitEditing={Keyboard.dismiss} style={[styles.input, loaded && styles.bodyFont]} />
        </Field>
        <Field label={messages.start} loaded={loaded}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${messages.start}: ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(startedAt)}`} onPress={() => openPicker('startedAt')} style={styles.control}>{text(new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(startedAt), styles.body, styles.bodyFont)}</Pressable>
        </Field>
        <View style={styles.reminder}>
          <View style={styles.reminderHeader}>{text(messages.firstCheck, styles.subtitle, styles.headingFont)}{text(messages.optional, styles.label, styles.labelFont)}</View>
          <View style={styles.row}>
            <Field label={messages.date} loaded={loaded} error={error === 'date' ? messages.missingDate : undefined}>
              <Pressable ref={dateRef} accessibilityRole="button" accessibilityLabel={`${messages.date}: ${displayDate(reminderDate)}`} onPress={() => openPicker('reminderDate')} style={[styles.control, error === 'date' && styles.invalid]}>{text(displayDate(reminderDate), styles.body, styles.bodyFont)}</Pressable>
            </Field>
            <Field label={messages.time} loaded={loaded} error={error === 'time' ? messages.missingTime : undefined}>
              <Pressable ref={timeRef} accessibilityRole="button" accessibilityLabel={`${messages.time}: ${displayTime(reminderTime)}`} onPress={() => openPicker('reminderTime')} style={[styles.control, error === 'time' && styles.invalid]}>{text(displayTime(reminderTime), styles.body, styles.bodyFont)}</Pressable>
            </Field>
          </View>
          {text(messages.reminderHint, styles.hint, styles.bodyFont)}
          {(reminderDate || reminderTime) && <Pressable accessibilityRole="button" onPress={() => { setReminderDate(null); setReminderTime(null); setError(null); }} style={styles.remove}>{text(messages.removeReminder, styles.label, styles.labelFont)}</Pressable>}
        </View>
        {error === 'save' && <Text accessibilityRole="alert" accessibilityLanguage={locale} style={styles.error}>{messages.saveError}</Text>}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} onPress={() => void save()} style={[styles.primary, saving && styles.disabled]}>{text(saving ? messages.loading : messages.save, styles.actionWhite, styles.actionFont)}</Pressable>
        <View style={styles.list}>{text(messages.batches, styles.subtitle, styles.headingFont)}{batches.length ? batches.map((batch) => { try { const data = JSON.parse(batch.snapshot) as { name?: string }; return <Text key={batch.id} accessibilityLanguage={locale} style={styles.body}>{data.name}</Text>; } catch { return null; } }) : text(messages.noBatches, styles.body, styles.bodyFont)}</View>
      </>}
    </ScrollView>
    {picker && <DateTimePicker testID={picker} value={picker === 'startedAt' ? startedAt : picker === 'reminderDate' ? reminderDate ?? new Date() : reminderTime ?? new Date()} mode={picker === 'reminderTime' ? 'time' : 'date'} display="default" onChange={onPickerChange} onDismiss={() => { activePicker.current = null; setPicker(null); }} />}
  </SafeAreaView>;
}

function Field({ label, loaded, error, children }: { label: string; loaded: boolean; error?: string; children: React.ReactNode }) {
  return <View style={styles.field}><Text accessibilityLanguage={locale} style={[styles.label, loaded && { fontFamily: fonts.label }]}>{label}</Text>{children}{error && <Text accessibilityRole="alert" accessibilityLanguage={locale} style={styles.error}>{error}</Text>}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream }, content: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40, gap: 18 },
  title: { color: colors.fig, fontSize: 36, lineHeight: 40, letterSpacing: -1.2 }, headingFont: { fontFamily: fonts.heading }, bodyFont: { fontFamily: fonts.body }, labelFont: { fontFamily: fonts.label }, actionFont: { fontFamily: fonts.action },
  field: { flex: 1, gap: 4 }, label: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: '600' }, input: { minHeight: 56, borderWidth: 1, borderColor: '#89747D', borderRadius: 12, backgroundColor: colors.paper, paddingHorizontal: 13, color: colors.ink, fontSize: 16 },
  control: { minHeight: 56, justifyContent: 'center', borderWidth: 1, borderColor: '#89747D', borderRadius: 12, backgroundColor: colors.paper, paddingHorizontal: 13 }, body: { color: colors.ink, fontSize: 16, lineHeight: 22 }, options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.paper }, optionSelected: { borderColor: colors.fig, backgroundColor: colors.peach },
  reminder: { padding: 14, gap: 12, borderWidth: 1, borderColor: colors.divider, borderRadius: 18, backgroundColor: colors.paper }, reminderHeader: { minHeight: 48, margin: -14, marginBottom: 0, paddingHorizontal: 14, backgroundColor: colors.peach, borderTopLeftRadius: 17, borderTopRightRadius: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, subtitle: { color: colors.fig, fontSize: 22, lineHeight: 26, letterSpacing: -0.35, fontWeight: '700' }, row: { flexDirection: 'row', gap: 10 }, hint: { color: colors.muted, fontSize: 15, lineHeight: 21 }, invalid: { borderWidth: 2, borderColor: '#884B43' }, error: { color: '#884B43', fontSize: 14, lineHeight: 20 },
  primary: { alignSelf: 'center', minHeight: 60, justifyContent: 'center', paddingHorizontal: 24, borderRadius: 30, backgroundColor: colors.fig }, disabled: { opacity: 0.6 }, action: { color: colors.fig, fontSize: 16, lineHeight: 22, fontWeight: '700' }, actionWhite: { color: colors.paper, fontSize: 16, lineHeight: 22, fontWeight: '700' }, secondary: { alignSelf: 'flex-end', paddingVertical: 12, paddingHorizontal: 18, borderWidth: 1, borderColor: colors.fig, borderRadius: 24, backgroundColor: colors.paper }, list: { borderTopWidth: 1, borderColor: colors.divider, paddingTop: 18, gap: 10 }, success: { padding: 15, borderRadius: 12, backgroundColor: colors.peach }, card: { padding: 18, gap: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.paper }, remove: { alignSelf: 'flex-start', paddingVertical: 8 },
});
