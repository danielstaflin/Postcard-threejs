import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/TopBar';
import { apache, fonts as typefaces, mit, ofl, packages } from '@/lib/licences.generated';
import { colors, fonts } from '@/theme/tokens';

/** Who made the parts Postling is built with. The licences ask for their text to come along with the app. */
export default function Credits() {
  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <TopBar title="Credits and licences" />
      <ScrollView contentContainerStyle={styles.page}>
        <H>Fonts</H>
        <P>Young Serif, Figtree, Bagel Fat One, Caveat, Courier Prime and Archivo, under the SIL Open Font License 1.1.</P>
        <Small>{typefaces.join('\n')}</Small>

        <H>The dove scene</H>
        <P>Drawn with Three.js, under the MIT License. The light comes from “Venice Sunset” by Greg Zaal, Poly Haven (CC0).</P>
        <Small>Copyright 2010-2021 Three.js Authors</Small>

        <H>Software</H>
        <Small>{packages.map((p) => `${p.name} (${p.license})${p.copyright ? `\n${p.copyright}` : ''}`).join('\n\n')}</Small>

        <H>SIL Open Font License</H>
        <Small>{ofl}</Small>
        <H>MIT License</H>
        <Small>{mit}</Small>
        <H>Apache License 2.0</H>
        <Small>{apache}</Small>
      </ScrollView>
    </SafeAreaView>
  );
}

const H = ({ children }: { children: string }) => (
  <Text style={styles.h} accessibilityRole="header">
    {children}
  </Text>
);
const P = ({ children }: { children: string }) => <Text style={styles.p}>{children}</Text>;
const Small = ({ children }: { children: string }) => <Text style={styles.small}>{children}</Text>;

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 10, paddingBottom: 60 },
  h: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink, marginTop: 14 },
  p: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 25, color: colors.ink },
  small: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, color: colors.mute },
});
