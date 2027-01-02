import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { BagelFatOne_400Regular } from '@expo-google-fonts/bagel-fat-one/400Regular';
import { Caveat_600SemiBold } from '@expo-google-fonts/caveat/600SemiBold';
import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans/700Bold';
import { YoungSerif_400Regular } from '@expo-google-fonts/young-serif/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { openLettersFromNotifications } from '@/lib/push';
import { DraftProvider } from '@/state/draft';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    YoungSerif_400Regular,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    BagelFatOne_400Regular,
    // What a card can be lettered in.
    Figtree_600SemiBold,
    Caveat_600SemiBold,
    CourierPrime_400Regular,
    Archivo_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  useEffect(() => openLettersFromNotifications(), []);

  if (!loaded && !error) return null;

  return (
    <DraftProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="write" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="send" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="sent/[code]" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="c/[code]/index" />
        <Stack.Screen name="c/[code]/open" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="c/[code]/read" />
        <Stack.Screen name="dev/scene" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
    </DraftProvider>
  );
}
