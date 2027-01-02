import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { colors } from '@/theme/tokens';
import { playHaptic } from './haptics';
import { parseSceneEvent, type SceneCard, type SceneCue, type SceneEvent, type SceneMode } from './protocol';
import sceneHtml from './sceneHtml.generated';

type Props = {
  mode: SceneMode;
  /** Can arrive after mounting: the page starts loading at once and plays when the card is in. */
  card: SceneCard | null;
  /** Tells a sealed letter what to do next. Set it back to null between two cues. */
  cue?: SceneCue | null;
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
export function DoveScene({ mode, card, cue, showFps, onEvent }: Props) {
  // Only the card known at mount goes in before load; a later one is sent once the page is ready.
  const [first] = useState(card);
  const handoff = useMemo(
    () =>
      `window.__POSTLING_Q=${JSON.stringify(showFps ? '?embed&fps' : '?embed')};` +
      // The scene is a web page, so the phone's text size has to be handed to it.
      `window.__POSTLING_FS=${Math.min(1.6, Math.max(1, PixelRatio.getFontScale()))};` +
      (first ? `window.__POSTLING_PLAY=${JSON.stringify({ type: 'postcard-play', mode, card: first })};` : '') +
      'true;',
    [mode, first, showFps],
  );
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const [ready, setReady] = useState(false);
  const sent = useRef(!!first);
  useEffect(() => {
    if (!ready || !card || sent.current) return;
    sent.current = true;
    const msg = JSON.stringify(JSON.stringify({ type: 'postcard-play', mode, card }));
    web.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message',{data:${msg}}));true;`);
  }, [ready, card, mode]);

  useEffect(() => {
    if (!cue) return;
    const msg = JSON.stringify(JSON.stringify({ type: 'postcard-cue', cue }));
    web.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message',{data:${msg}}));true;`);
  }, [cue]);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      const ev = parseSceneEvent(e.nativeEvent.data);
      if (!ev) return;
      if (ev.ev === 'ready') setReady(true);
      if (ev.ev === 'haptic') playHaptic(ev.p);
      onEvent?.(ev);
    },
    [onEvent],
  );

  return (
    <View style={styles.fill}>
      <WebView
        ref={web}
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
