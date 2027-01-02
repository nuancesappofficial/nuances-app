import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Reanimated, {
  Easing,
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import type { UILanguage } from '@services/settings/userSettings';
import { AUTH_NUANCE_PAIRS } from '../../../features/auth/authNuancePairs';
import { useAppIsActive } from '../../../hooks/useAppIsActive';
import { tUI } from '../../../i18n/uiLanguage';
import { AUTH_COLORS } from '../../../theme/authTheme';

const CAMERA = require('../../../../assets/app/app_icons/icon_cutout2.png');
const CAMERA_RATIO = 615 / 496;
const SWAP_INTERVAL_MS = 3200;
const THUMB_SIZE = 18;
const CARD_HEIGHT = 244;
const SLIDES = AUTH_NUANCE_PAIRS.flatMap((pair) =>
  pair.sides.map((side) => ({ ...side, shared: pair.shared }))
);

/**
 * The camera prints one card, then the card swaps between two words that share
 * a meaning but not a tone. It advances on its own (never with Reduce Motion)
 * and on tap.
 */
export function NuancePrintCardUI({
  uiLanguage,
  compact,
  paused,
}: {
  uiLanguage: UILanguage;
  compact: boolean;
  paused: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const isAppActive = useAppIsActive();
  const [index, setIndex] = React.useState(0);
  const [trackWidth, setTrackWidth] = React.useState(0);
  const slide = SLIDES[index];
  const print = useSharedValue(reduceMotion ? 1 : 0);
  const tone = useSharedValue(slide.tone);
  const cameraHeight = compact ? 92 : 124;
  // The card starts under the camera's lower edge, as if coming out of the slot.
  const overlap = cameraHeight * 0.34;

  const advance = React.useCallback(() => setIndex((current) => (current + 1) % SLIDES.length), []);

  React.useEffect(() => {
    if (reduceMotion) {
      print.value = 1;
      return;
    }
    print.value = withDelay(620, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
  }, [print, reduceMotion]);

  React.useEffect(() => {
    tone.value = reduceMotion
      ? slide.tone
      : withTiming(slide.tone, { duration: 620, easing: Easing.inOut(Easing.cubic) });
  }, [reduceMotion, slide.tone, tone]);

  // Restarts on every change, so a tap always gives the new word its full time.
  React.useEffect(() => {
    if (reduceMotion || paused || !isAppActive) return;
    const timer = setTimeout(advance, index === 0 ? SWAP_INTERVAL_MS + 900 : SWAP_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [advance, index, isAppActive, paused, reduceMotion]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (print.value - 1) * CARD_HEIGHT }],
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(tone.value, [0.1, 0.9], [AUTH_COLORS.coral, AUTH_COLORS.blue]),
    transform: [{ translateX: tone.value * Math.max(0, trackWidth - THUMB_SIZE) }],
  }));
  const fade = reduceMotion ? undefined : FadeIn.duration(320);

  return (
    <View style={styles.wrap}>
      <View style={[styles.slot, { marginTop: cameraHeight - overlap }]}>
        <Reanimated.View style={cardStyle}>
          <Pressable
            onPress={advance}
            accessibilityRole="button"
            accessibilityLabel={`${slide.shared[uiLanguage]}. ${slide.word}: ${slide.gloss[uiLanguage]}`}
            style={[styles.card, { paddingTop: overlap + 8 }]}
          >
            <Text style={styles.shared} numberOfLines={1}>
              {slide.shared[uiLanguage]}
            </Text>
            <Reanimated.View key={slide.word} entering={fade}>
              <Text style={styles.word} numberOfLines={1}>
                {slide.word}
              </Text>
              <Text style={styles.sentence} numberOfLines={1}>
                {slide.sentence}
              </Text>
              <Text style={styles.gloss} numberOfLines={1}>
                {slide.gloss[uiLanguage]}
              </Text>
            </Reanimated.View>
            <View style={styles.toneRow}>
              <Text style={styles.toneLabel}>{tUI(uiLanguage, 'auth.toneNegative')}</Text>
              <View style={styles.track} onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}>
                <View style={styles.trackLine} />
                <Reanimated.View style={[styles.thumb, thumbStyle]} />
              </View>
              <Text style={styles.toneLabel}>{tUI(uiLanguage, 'auth.tonePositive')}</Text>
            </View>
          </Pressable>
        </Reanimated.View>
      </View>
      <Image
        source={CAMERA}
        style={[styles.camera, { height: cameraHeight, width: cameraHeight * CAMERA_RATIO }]}
        resizeMode="contain"
        accessible={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    width: '100%',
  },
  camera: {
    position: 'absolute',
    top: 0,
  },
  slot: {
    // Clips the card while it is still inside the camera.
    height: CARD_HEIGHT,
    overflow: 'hidden',
    width: '100%',
  },
  card: {
    backgroundColor: AUTH_COLORS.paper,
    borderRadius: 20,
    height: CARD_HEIGHT,
    justifyContent: 'space-between',
    paddingBottom: 18,
    paddingHorizontal: 22,
  },
  shared: {
    color: AUTH_COLORS.inkMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  word: {
    color: AUTH_COLORS.ink,
    fontFamily: 'Anton-Regular',
    fontSize: 46,
    lineHeight: 60,
  },
  sentence: {
    color: AUTH_COLORS.inkMuted,
    fontFamily: 'NotoSerif-Italic',
    fontSize: 15,
    lineHeight: 22,
  },
  gloss: {
    color: AUTH_COLORS.ink,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 27,
    marginTop: 6,
  },
  toneRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  toneLabel: {
    color: AUTH_COLORS.inkMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  track: {
    flex: 1,
    height: THUMB_SIZE,
    justifyContent: 'center',
  },
  trackLine: {
    backgroundColor: 'rgba(11,11,12,0.14)',
    borderRadius: 2,
    height: 4,
  },
  thumb: {
    borderColor: AUTH_COLORS.paper,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 3,
    height: THUMB_SIZE,
    left: 0,
    position: 'absolute',
    width: THUMB_SIZE,
  },
});
