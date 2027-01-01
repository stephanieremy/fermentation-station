import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { NotebookProvider } from '../storage/NotebookProvider';
import { colors } from '../ui/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <NotebookProvider>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }}
        />
      </NotebookProvider>
    </>
  );
}
