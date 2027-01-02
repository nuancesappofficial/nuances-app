import React from 'react';
import {
  Animated,
  Easing,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isDevTestAccountEntryEnabled } from '../../../features/auth/devEntryPolicy';
import { tUI } from '../../../i18n/uiLanguage';
import { getNativeUILanguageFromDevice } from '../../../services/settings/userSettings';
import { AUTH_COLORS } from '../../../theme/authTheme';
import LightPressable from '../shared/LightPressable';
import { NuancePrintCardUI } from './NuancePrintCardUI';

// "跟「懶得查」|說 [bye bye！]" → lines split on |, [ ] marks the blue accent.
function AuthSlogan({ text, compact }: { text: string; compact: boolean }) {
  return (
    <Text
      accessibilityRole="header"
      style={[styles.slogan, compact ? styles.sloganCompact : null]}
      numberOfLines={3}
      adjustsFontSizeToFit
    >
      {text.split('|').map((line, lineIndex) => (
        <Text key={lineIndex}>
          {lineIndex > 0 ? '\n' : ''}
          {line.split(/\[(.+?)\]/).map((part, partIndex) =>
            partIndex % 2 === 1 ? (
              <Text key={partIndex} style={{ color: AUTH_COLORS.blue }}>
                {part}
              </Text>
            ) : (
              part
            )
          )}
        </Text>
      ))}
    </Text>
  );
}

function SignInButton({
  icon,
  label,
  primary,
  loading,
  onPress,
}: {
  icon: 'logo-apple' | 'logo-google';
  label: string;
  primary: boolean;
  loading: boolean;
  onPress: () => void;
}) {
  const color = primary ? AUTH_COLORS.ink : AUTH_COLORS.paper;
  return (
    <LightPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: loading, busy: loading }}
      style={loading ? styles.buttonDisabled : null}
      contentStyle={[styles.button, primary ? styles.buttonPrimary : styles.buttonOutline]}
      onPress={onPress}
      disabled={loading}
      pressedScale={0.985}
      pressedOpacity={0.94}
    >
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </LightPressable>
  );
}

export default function AuthGateUI({
  onPressGoogle,
  onPressApple,
  onPressTestAccount,
  loading,
}: {
  onPressGoogle: () => void;
  onPressApple: () => void;
  onPressTestAccount?: () => void;
  loading: boolean;
}) {
  const uiLanguage = getNativeUILanguageFromDevice();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const compact = windowHeight < 740;
  const isIOS = Platform.OS === 'ios';
  const intro = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    const animation = Animated.timing(intro, {
      toValue: 1,
      duration: 620,
      delay: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [intro]);

  const connecting = tUI(uiLanguage, 'auth.connecting');

  return (
    <View style={styles.container}>
      <ScrollView
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + (compact ? 16 : 36),
            paddingBottom: Math.max(insets.bottom, 12) + 12,
          },
        ]}
      >
        <Animated.View style={{ opacity: intro }}>
          <AuthSlogan text={tUI(uiLanguage, 'auth.slogan')} compact={compact} />
        </Animated.View>

        <View style={styles.stage}>
          <NuancePrintCardUI uiLanguage={uiLanguage} compact={compact} paused={loading} />
        </View>

        <Animated.View style={[styles.actions, { opacity: intro }]}>
          {isIOS ? (
            <SignInButton
              icon="logo-apple"
              label={loading ? connecting : tUI(uiLanguage, 'auth.continueWithApple')}
              primary
              loading={loading}
              onPress={onPressApple}
            />
          ) : null}
          {/* Apple leads on iOS, so Google steps back to an outline; on Android it is the only option. */}
          <SignInButton
            icon="logo-google"
            label={loading ? connecting : tUI(uiLanguage, 'auth.continueWithGoogle')}
            primary={!isIOS}
            loading={loading}
            onPress={onPressGoogle}
          />
          {isDevTestAccountEntryEnabled() && onPressTestAccount ? (
            <LightPressable onPress={onPressTestAccount} disabled={loading}>
              <Text style={styles.devTestAccount}>Fresh Test Account (Dev)</Text>
            </LightPressable>
          ) : null}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: AUTH_COLORS.navy,
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 480,
    paddingHorizontal: 24,
    width: '100%',
  },
  slogan: {
    color: AUTH_COLORS.paper,
    fontSize: 38,
    fontWeight: '900',
    lineHeight: 50,
  },
  sloganCompact: {
    fontSize: 30,
    lineHeight: 39,
  },
  stage: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  actions: {
    gap: 12,
  },
  button: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 58,
    paddingHorizontal: 24,
  },
  buttonPrimary: {
    backgroundColor: AUTH_COLORS.paper,
  },
  buttonOutline: {
    borderColor: 'rgba(243,239,231,0.34)',
    borderWidth: 1.5,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '700',
  },
  devTestAccount: {
    color: AUTH_COLORS.paper,
    fontSize: 13,
    fontWeight: '700',
    paddingVertical: 8,
    textAlign: 'center',
  },
});
