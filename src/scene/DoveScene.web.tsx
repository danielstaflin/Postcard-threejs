import { useEffect, useRef } from 'react';

import { parseSceneEvent, type SceneCard, type SceneEvent, type SceneMode } from './protocol';

type Props = {
  mode: SceneMode;
  card: SceneCard;
  showFps?: boolean;
  onEvent?: (e: SceneEvent) => void;
};

/** On the web card page the scene runs in an iframe from the same origin. */
export function DoveScene({ mode, card, showFps, onEvent }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const ev = parseSceneEvent(e.data);
      if (!ev) return;
      if (ev.ev === 'ready') frame.current?.contentWindow?.postMessage({ type: 'postcard-play', mode, card }, '*');
      onEvent?.(ev);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [mode, card, onEvent]);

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
