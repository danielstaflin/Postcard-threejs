import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { BagelFatOne_400Regular } from '@expo-google-fonts/bagel-fat-one/400Regular';
import { Caveat_600SemiBold } from '@expo-google-fonts/caveat/600SemiBold';
import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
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
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    BagelFatOne_400Regular,
    // Story type choices.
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
        <Stack.Screen name="write" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="handwriting" options={{ presentation: 'fullScreenModal' }} />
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
