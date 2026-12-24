import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import type { Theme as NavTheme } from '@react-navigation/native';
import { BottomTabBar, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { Image, View } from 'react-native';
import { Text } from '../theme/Text.tsx';
import { FONT } from '../theme/fonts.ts';
import { verseCount } from '@shared/constants.ts';
import { SANSKRIT_LABELS as SA, adhyayaLabel, devanagariNumber, shlokaLabel } from '@shared/sanskrit.ts';
import { Bookmark, BookOpen, Compass, House, Search, Settings } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { SERIF, useTheme } from '../theme/ThemeContext.tsx';
import { IconButton } from '../components/ui.tsx';
import HomeScreen from '../screens/HomeScreen.tsx';
import ReadScreen from '../screens/ReadScreen.tsx';
import ChapterScreen from '../screens/ChapterScreen.tsx';
import VerseScreen from '../screens/VerseScreen.tsx';
import { ExploreScreen, TopicScreen } from '../screens/ExploreScreens.tsx';
import SearchScreen from '../screens/SearchScreen.tsx';
import SavedScreen from '../screens/SavedScreen.tsx';
import SettingsScreen from '../screens/SettingsScreen.tsx';
import OfflineScreen from '../screens/OfflineScreen.tsx';
import { MiniPlayer } from '../components/MiniPlayer.tsx';
import { navigationRef } from './ref.ts';
import { useRootNav } from './types.ts';
import type { RootStackParamList, TabParamList } from './types.ts';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function HeaderActions() {
  const nav = useRootNav();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon={Search} label="Search" onPress={() => nav.navigate('Search')} />
      <IconButton icon={Settings} label="Settings" onPress={() => nav.navigate('Settings')} />
    </View>
  );
}

function BrandTitle() {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Image source={require('../../assets/logo-small.png')} style={{ width: 40, height: 40, borderRadius: 10 }} accessibilityIgnoresInvertColors />
      <Text accessibilityRole="header" style={{ fontFamily: FONT.sanskrit, fontSize: 20, lineHeight: 30, color: colors.text }}>
        {SA.appName}
      </Text>
    </View>
  );
}

function Tabs() {
  const { colors } = useTheme();
  // Icons fill when focused, like the design's filled Material Symbols.
  const icon =
    (Icon: LucideIcon) =>
    ({ color, focused }: { color: string; focused: boolean }) => (
      <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? colors.goldPill : 'transparent' }}>
        <Icon color={color} size={22} strokeWidth={1.75} fill={focused ? color : 'none'} />
      </View>
    );
  return (
    <Tab.Navigator
      tabBar={(props) => (
        <View>
          <MiniPlayer />
          <BottomTabBar {...props} />
        </View>
      )}
      screenOptions={{
        headerRight: () => <HeaderActions />,
        headerRightContainerStyle: { paddingRight: 8 },
        headerTitleAlign: 'left',
        headerStyle: { backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.border },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: FONT.headline, fontSize: 20, color: colors.text },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontFamily: FONT.bodyMedium, fontSize: 12 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1 },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ headerTitle: () => <BrandTitle />, title: 'Gita Saarthi', tabBarLabel: 'Home', tabBarIcon: icon(House) }} />
      <Tab.Screen name="Read" component={ReadScreen} options={{ title: 'Chapters', tabBarLabel: 'Chapters', tabBarIcon: icon(BookOpen) }} />
      <Tab.Screen name="Explore" component={ExploreScreen} options={{ tabBarLabel: 'Explore', tabBarIcon: icon(Compass) }} />
      <Tab.Screen name="Saved" component={SavedScreen} options={{ tabBarLabel: 'Saved', tabBarIcon: icon(Bookmark) }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { colors, isDark } = useTheme();
  const navTheme: NavTheme = {
    ...DefaultTheme,
    dark: isDark,
    colors: {
      ...DefaultTheme.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.accent,
    },
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer ref={navigationRef} theme={navTheme}>
        <Stack.Navigator
          // The chanting keeps playing across screens: other screens show the mini player at the bottom (the tabs carry it above their bar).
          screenLayout={({ route, children }) =>
            route.name === 'Tabs' ? (
              children
            ) : (
              <View style={{ flex: 1 }}>
                <View style={{ flex: 1 }}>{children}</View>
                <MiniPlayer screen={route} />
              </View>
            )
          }
          screenOptions={{
            headerTitleStyle: { fontFamily: SERIF, fontSize: 17, color: colors.text },
            headerTitleAlign: 'center',
            headerStyle: { backgroundColor: colors.bg },
            headerShadowVisible: false,
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
          <Stack.Screen name="Chapter" component={ChapterScreen} options={({ route }) => ({ title: adhyayaLabel(route.params.chapter) })} />
          <Stack.Screen name="Verse" component={VerseScreen} options={({ route }) => ({ title: `${shlokaLabel(route.params.verse)} / ${devanagariNumber(verseCount(route.params.chapter))}` })} />
          <Stack.Screen name="Topic" component={TopicScreen} options={{ title: 'Life Wisdom' }} />
          <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Search' }} />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
          <Stack.Screen name="Offline" component={OfflineScreen} options={{ title: 'Offline content' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}
