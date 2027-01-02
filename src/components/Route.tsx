import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors } from '@/theme/tokens';
import { Pigeon } from './Pigeon';

/** Drawn in a fixed 360 x 300 box and scaled to the screen width. */
const W = 360;
const H = 300;

/**
 * "On its way": a made-up landscape from the sender (left) to the recipient
 * (right), with the dove placed on the route by how much of the wait has
 * passed. The sky warms from night to dawn as it gets closer.
 */
export function Route({ progress }: { progress: number }) {
  const w = W;

  const p0 = { x: 28, y: H * 0.66 };
  const p2 = { x: w - 28, y: H * 0.66 };
  const p1 = { x: w / 2, y: H * 0.1 };
  const at = (t: number) => ({
    x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * p1.x + t ** 2 * p2.x,
    y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * p1.y + t ** 2 * p2.y,
  });
  const t = Math.min(1, Math.max(0, progress));
  const dove = at(t);
  // Control point that traces the travelled part of the same curve.
  const c = { x: (1 - t) * p0.x + t * p1.x, y: (1 - t) * p0.y + t * p1.y };
  const route = `M${p0.x} ${p0.y} Q${p1.x} ${p1.y} ${p2.x} ${p2.y}`;
  const travelled = `M${p0.x} ${p0.y} Q${c.x} ${c.y} ${dove.x} ${dove.y}`;
  const dawn = 0.15 + 0.85 * t;

  return (
    <View
      style={styles.box}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`The dove is ${Math.round(t * 100)} percent of the way`}>
      <>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="1" y2="0.4">
              <Stop offset="0" stopColor="#2E3550" />
              <Stop offset="0.6" stopColor="#6E6A86" stopOpacity={1} />
              <Stop offset="1" stopColor={colors.ochre} stopOpacity={dawn} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={H} fill="#2E3550" />
          <Rect width={w} height={H} fill="url(#sky)" />
          <Circle cx={w - 46} cy={H * 0.5} r={26} fill="#F4D58A" opacity={0.25 + 0.6 * t} />
          {/* Far hills, then near fields with hedgerows. */}
          <Path d={`M0 ${H * 0.7} Q${w * 0.25} ${H * 0.58} ${w * 0.5} ${H * 0.68} T${w} ${H * 0.64} V${H} H0 Z`} fill="#55654A" />
          <Path d={`M0 ${H * 0.8} Q${w * 0.3} ${H * 0.7} ${w * 0.6} ${H * 0.79} T${w} ${H * 0.76} V${H} H0 Z`} fill="#6F7F55" />
          <Path
            d={`M${w * 0.12} ${H} L${w * 0.3} ${H * 0.78} M${w * 0.52} ${H} L${w * 0.6} ${H * 0.79} M${w * 0.78} ${H} L${w * 0.86} ${H * 0.77}`}
            stroke="#4C5C33"
            strokeWidth={3}
          />
          <Path
            d={route}
            stroke="#F3EEE6"
            strokeOpacity={0.55}
            strokeWidth={2.5}
            strokeDasharray="2 9"
            strokeLinecap="round"
            fill="none"
          />
          <Path d={travelled} stroke="#F3EEE6" strokeWidth={3} strokeLinecap="round" fill="none" />
          <Circle cx={p0.x} cy={p0.y} r={7} fill="#F3EEE6" />
          <Circle cx={p2.x} cy={p2.y} r={9} fill={colors.ochre} stroke="#F3EEE6" strokeWidth={3} />
        </Svg>
        <View style={[styles.dove, { left: `${(dove.x / W) * 100}%`, top: `${(dove.y / H) * 100}%` }]}>
          <Pigeon size={60} body="#F3EEE6" />
        </View>
      </>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    aspectRatio: W / H,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#2E3550',
  },
  dove: { position: 'absolute', marginLeft: -30, marginTop: -34 },
});
