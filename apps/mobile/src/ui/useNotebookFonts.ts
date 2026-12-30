import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
import { SourceSans3_700Bold } from '@expo-google-fonts/source-sans-3/700Bold';
import { useFonts } from 'expo-font';

import { fonts } from './theme';

export function useNotebookFonts() {
  const [loaded] = useFonts({
    [fonts.heading]: BricolageGrotesque_700Bold,
    [fonts.body]: SourceSans3_400Regular,
    [fonts.label]: SourceSans3_600SemiBold,
    [fonts.action]: SourceSans3_700Bold,
  });
  return loaded;
}
