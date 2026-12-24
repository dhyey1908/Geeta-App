import { View } from 'react-native';
import { useTheme } from '../theme/ThemeContext.tsx';
import { HomeContinue, HomeFeelings, HomeHeader, HomeHero } from '../components/HomeSections.tsx';
import { Screen } from '../components/ui.tsx';

/** Home is deliberately short: today's shloka, a way back to the last verse, and the feelings shortcuts. */
export default function HomeScreen() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <HomeHeader />
      <Screen style={{ gap: 12, paddingTop: 6 }}>
        <HomeHero />
        <HomeContinue />
        <HomeFeelings />
      </Screen>
    </View>
  );
}
