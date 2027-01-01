import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { locale, messages } from './messages';
import { colors, fonts } from './theme';
import { useNotebookFonts } from './useNotebookFonts';

type Props = { state: 'loading' | 'empty' } | { state: 'error'; onRetry: () => void };

export function NotebookScreen(props: Props) {
  // Loading and recovery must be readable even if font registration failed.
  const loaded = useNotebookFonts();
  const ready = props.state === 'empty';
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <Text accessibilityLanguage={locale} style={[styles.label, loaded && styles.labelFont]}>
            {messages.appName}
          </Text>
          <Text
            accessibilityLanguage={locale}
            accessibilityRole="header"
            style={[styles.title, loaded && styles.headingFont]}
          >
            {messages.homeTitle}
          </Text>
        </View>

        {props.state === 'loading' ? (
          <View
            style={styles.card}
            accessible
            accessibilityRole="progressbar"
            accessibilityState={{ busy: true }}
            accessibilityLabel={messages.loading}
            accessibilityLanguage={locale}
          >
            <ActivityIndicator color={colors.fig} />
            <Text style={[styles.body, loaded && styles.bodyFont]}>{messages.loading}</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <View
              accessible
              accessibilityLanguage={locale}
              accessibilityRole={ready ? 'text' : 'alert'}
              accessibilityLiveRegion={ready ? 'polite' : 'assertive'}
              style={styles.message}
            >
              <Text style={[styles.subtitle, loaded && styles.headingFont]}>
                {ready ? messages.emptyTitle : messages.errorTitle}
              </Text>
              <Text style={[styles.body, loaded && styles.bodyFont]}>
                {ready ? messages.emptyBody : messages.errorBody}
              </Text>
            </View>
            {props.state === 'error' && (
              <Pressable
                accessibilityRole="button"
                accessibilityLanguage={locale}
                accessibilityLabel={messages.retry}
                onPress={props.onRetry}
                style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
              >
                <Text style={[styles.retryText, loaded ? styles.actionFont : styles.bold]}>
                  {messages.retry}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 24, paddingVertical: 30, gap: 44 },
  label: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  title: { color: colors.fig, fontSize: 36, lineHeight: 40, letterSpacing: -1.2, marginTop: 2 },
  actionFont: { fontFamily: fonts.action },
  bold: { fontWeight: '700' },
  labelFont: { fontFamily: fonts.label },
  bodyFont: { fontFamily: fonts.body },
  headingFont: { fontFamily: fonts.heading },
  card: {
    backgroundColor: colors.paper,
    borderColor: colors.divider,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  message: { gap: 8 },
  subtitle: { color: colors.ink, fontSize: 20, lineHeight: 26 },
  body: { color: colors.muted, fontSize: 16, lineHeight: 22 },
  retry: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.fig,
    borderRadius: 24,
  },
  pressed: { backgroundColor: colors.peach },
  retryText: { color: colors.fig, fontSize: 16, lineHeight: 22 },
});
