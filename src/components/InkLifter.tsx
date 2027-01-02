import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import type { ImageRef } from '@/data/types';
import { INK_LIFT_JS } from '@/lib/inkLift';

type Props = {
  /** The photo of the paper, as a data URI. */
  src: string;
  /** A drawing: keep its colours. */
  colour?: boolean;
  onDone: (ink: ImageRef) => void;
  onError: (message: string) => void;
};

/** Lifts the ink off a photo in a hidden web view (phones have no canvas of their own). */
export function InkLifter({ src, colour = false, onDone, onError }: Props) {
  const run = useMemo(
    () =>
      `(function(){const post=m=>window.ReactNativeWebView.postMessage(JSON.stringify(m));` +
      `liftInk(${JSON.stringify(src)}, { colour: ${colour} }).then(r=>post({ok:true,r}),e=>post({ok:false,e:String(e&&e.message||e)}))})();true;`,
    [src, colour],
  );

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.ok) onDone({ uri: m.r.uri, width: m.r.width, height: m.r.height });
      else onError(m.e);
    } catch {
      onError('Something went wrong');
    }
  };

  return (
    <View style={styles.hidden} pointerEvents="none" aria-hidden>
      <WebView
        key={src.length + src.slice(-32)}
        source={{ html: HTML, baseUrl: 'https://ink.postling.local/' }}
        injectedJavaScript={run}
        onMessage={onMessage}
        originWhitelist={['*']}
      />
    </View>
  );
}

const HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><script>${INK_LIFT_JS}</script></body></html>`;

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' },
});
