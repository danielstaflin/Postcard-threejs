import { useEffect, useRef, useState } from 'react';

import { parseSceneEvent, type SceneCard, type SceneCue, type SceneEvent, type SceneMode } from './protocol';

type Props = {
  mode: SceneMode;
  card: SceneCard | null;
  cue?: SceneCue | null;
  showFps?: boolean;
  onEvent?: (e: SceneEvent) => void;
};

/** On the web card page the scene runs in an iframe from the same origin. It starts loading before the card is in. */
export function DoveScene({ mode, card, cue, showFps, onEvent }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const sent = useRef(false);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const ev = parseSceneEvent(e.data);
      if (!ev) return;
      if (ev.ev === 'ready') setReady(true);
      onEvent?.(ev);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onEvent]);

  useEffect(() => {
    if (!ready || !card || sent.current) return;
    sent.current = true;
    frame.current?.contentWindow?.postMessage({ type: 'postcard-play', mode, card }, '*');
  }, [ready, card, mode]);

  useEffect(() => {
    if (cue) frame.current?.contentWindow?.postMessage({ type: 'postcard-cue', cue }, '*');
  }, [cue]);

  return (
    <iframe
      ref={frame}
      src={`/scene/index.html?embed${showFps ? '&fps' : ''}`}
      title={mode === 'send' ? 'Seal and send your card' : 'Your card arrives'}
      allow="autoplay"
      style={{ border: 0, width: '100%', height: '100%', display: 'block', background: '#EAE2D6' }}
    />
  );
}
