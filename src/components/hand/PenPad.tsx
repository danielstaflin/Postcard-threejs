import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { LiveLine } from '@/components/hand/HandCard';
import { lineOf, PEN_WIDTH } from '@/hand/layout';

/** Something to write on with a finger, `w` by `h` hundredths big and `u` points each. Lies over what it writes on. */
export function PenPad({ w, h, u, hex, pen = PEN_WIDTH, label, onLine }: { w: number; h: number; u: number; hex: string; pen?: number; label: string; onLine: (points: number[][]) => void }) {
  const points = useRef<number[][]>([]);
  const [live, setLive] = useState('');
  const at = (e: GestureResponderEvent) => [e.nativeEvent.locationX / u, e.nativeEvent.locationY / u];
  const end = () => {
    const p = points.current;
    points.current = [];
    setLive('');
    if (p.length) onLine(p);
  };
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.pad]}
      accessible
      accessibilityLabel={label}
      accessibilityRole="image"
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        points.current = [at(e)];
        setLive(lineOf(points.current));
      }}
      onResponderMove={(e) => {
        const p = points.current;
        const [x, y] = at(e);
        const last = p[p.length - 1];
        // A line this long would be a minute without lifting the finger.
        if (!last || p.length > 2000 || Math.hypot(x - last[0], y - last[1]) < 0.35) return;
        p.push([x, y]);
        setLive(lineOf(p));
      }}
      onResponderRelease={end}
      onResponderTerminate={end}>
      {live ? <LiveLine d={live} hex={hex} u={u} w={w} h={h} width={pen} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Above whatever it writes on, also where pictures lift themselves (Android).
  pad: { zIndex: 5, elevation: 8, userSelect: 'none', touchAction: 'none' } as object,
});
