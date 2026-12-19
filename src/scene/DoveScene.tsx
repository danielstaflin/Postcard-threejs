import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { colors } from '@/theme/tokens';
import { playHaptic } from './haptics';
import { parseSceneEvent, type SceneCard, type SceneEvent, type SceneMode } from './protocol';
import sceneHtml from './sceneHtml.generated';

type Props = {
  mode: SceneMode;
  card: SceneCard;
  /** Show the frame-rate meter (used by the week 1 performance check). */
  showFps?: boolean;
  onEvent?: (e: SceneEvent) => void;
};

/**
 * The seal / send / open moment. It's the prototype's Three.js scene in a
 * WebView, so the app and the web card page share one scene. The page is
 * packed into the app (scripts/build-scene.mjs), so it works offline and
 * without a dev server. The card is handed over before the page loads; give
 * this a new `key` to play again.
 */
export function DoveScene({ mode, card, showFps, onEvent }: Props) {
  const handoff = useMemo(
    () =>
      `window.__POSTLING_Q=${JSON.stringify(showFps ? '?embed&fps' : '?embed')};` +
      `window.__POSTLING_PLAY=${JSON.stringify({ type: 'postcard-play', mode, card })};true;`,
    [mode, card, showFps],
  );

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      const ev = parseSceneEvent(e.nativeEvent.data);
      if (!ev) return;
      if (ev.ev === 'haptic') playHaptic(ev.p);
      onEvent?.(ev);
    },
    [onEvent],
  );

  return (
    <View style={styles.fill}>
      <WebView
        source={SOURCE}
        injectedJavaScriptBeforeContentLoaded={handoff}
        style={styles.fill}
        onMessage={onMessage}
        originWhitelist={['*']}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        bounces={false}
        overScrollMode="never"
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        webviewDebuggingEnabled={__DEV__}
      />
    </View>
  );
}

/** A fixed origin so the page has a normal web context. Nothing is fetched from it. */
const SOURCE = { html: sceneHtml, baseUrl: 'https://scene.postling.local/' };

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg2 },
});
