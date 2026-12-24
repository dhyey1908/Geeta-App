import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import type { Theme as NavTheme } from '@react-navigation/native';
import { BottomTabBar, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../theme/Text.tsx';
import { FONT } from '../theme/fonts.ts';
import { TOTAL_CHAPTERS, verseCount } from '@shared/constants.ts';
import { getTopic } from '@shared/topics.ts';
import { adhyayaLabel, devanagariNumber, shlokaLabel } from '@shared/sanskrit.ts';
import { Bookmark, BookOpen, Compass, Headphones, House, Search, Settings } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { SERIF, useTheme } from '../theme/ThemeContext.tsx';
import { IconButton } from '../components/ui.tsx';
import HomeScreen from '../screens/HomeScreen.tsx';
import ReadScreen from '../screens/ReadScreen.tsx';
import ChapterScreen from '../screens/ChapterScreen.tsx';
import VerseScreen from '../screens/VerseScreen.tsx';
import { ListenChapterScreen, ListenScreen } from '../screens/ListenScreens.tsx';
import { ExploreScreen, TopicScreen } from '../screens/ExploreScreens.tsx';
import SearchScreen from '../screens/SearchScreen.tsx';
import SavedScreen from '../screens/SavedScreen.tsx';
import SettingsScreen from '../screens/SettingsScreen.tsx';
import OfflineScreen from '../screens/OfflineScreen.tsx';
import { MiniPlayer } from '../components/MiniPlayer.tsx';
import PlayerScreen from '../screens/PlayerScreen.tsx';
import WelcomeScreen, { WELCOME_DONE_KEY } from '../screens/WelcomeScreen.tsx';
import { kv } from '../services/index.ts';
import { useProgress } from '../hooks/useStore.ts';
import { OFFLINE_DOWNLOADS } from '../lib/features.ts';
import { navigationRef } from './ref.ts';
import { useRootNav } from './types.ts';
import type { RootStackParamList, TabParamList } from './types.ts';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

/** Header title with a small line under it, like the web app's top bar. */
function TitleWithSubtitle({ title, subtitle, sanskrit }: { title: string; subtitle: string; sanskrit?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color: colors.text, fontSize: 19, lineHeight: sanskrit ? 28 : 24, fontWeight: '700', fontFamily: sanskrit ? FONT.sanskrit : undefined }}>{title}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{subtitle}</Text>
    </View>
  );
}

function HeaderActions() {
  const nav = useRootNav();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <IconButton icon={Search} label="Search" onPress={() => nav.navigate('Search')} />
      <IconButton icon={Settings} label="Settings" onPress={() => nav.navigate('Settings')} />
    </View>
  );
}

function Tabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // The chosen tab sits on a soft pill with a heavier stroke, like the web app's tab bar (a solid fill made
  // the outline icons look like blobs).
  const icon =
    (Icon: LucideIcon) =>
    ({ color, focused }: { color: string; focused: boolean }) => (
      <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? colors.goldPill : 'transparent' }}>
        <Icon color={color} size={22} strokeWidth={focused ? 2.25 : 1.75} />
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
        tabBarLabelStyle: { fontFamily: FONT.bodyMedium, fontSize: 12, marginTop: 2 },
        tabBarItemStyle: { paddingTop: 4 },
        // Room for the pill, the label and the phone's own bottom bar, so the labels are never cut off.
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1, height: 66 + insets.bottom, paddingBottom: insets.bottom + 4 },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ headerShown: false, title: 'Gita Saarthi', tabBarLabel: 'Home', tabBarIcon: icon(House) }} />
      <Tab.Screen name="Read" component={ReadScreen} options={{ title: 'Chapters', tabBarLabel: 'Chapters', tabBarIcon: icon(BookOpen) }} />
      <Tab.Screen name="Listen" component={ListenScreen} options={{ title: 'Listen', tabBarLabel: 'Listen', tabBarIcon: icon(Headphones) }} />
      <Tab.Screen name="Explore" component={ExploreScreen} options={{ tabBarLabel: 'Explore', tabBarIcon: icon(Compass) }} />
      <Tab.Screen name="Saved" component={SavedScreen} options={{ tabBarLabel: 'Saved', tabBarIcon: icon(Bookmark) }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { colors, isDark } = useTheme();
  const { state: progress } = useProgress();
  // A brand-new reader sees the welcome screen once; anyone with reading history goes straight in.
  const [initial, setInitial] = useState<'Tabs' | 'Welcome' | null>(null);
  useEffect(() => {
    const started = progress.last != null || Object.keys(progress.completed).length > 0;
    void kv.getItem(WELCOME_DONE_KEY).then((done) => setInitial(done === '1' || started ? 'Tabs' : 'Welcome'));
    // Decided once at start-up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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

  if (!initial) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer ref={navigationRef} theme={navTheme}>
        <Stack.Navigator
          initialRouteName={initial}
          // The chanting keeps playing across screens: other screens show the mini player at the bottom (the tabs carry it above their bar).
          screenLayout={({ route, children }) =>
            route.name === 'Tabs' || route.name === 'Welcome' || route.name === 'Player' ? (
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
          <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
          <Stack.Screen name="Chapter" component={ChapterScreen} options={({ route }) => ({ title: adhyayaLabel(route.params.chapter), headerTitle: () => <TitleWithSubtitle sanskrit title={adhyayaLabel(route.params.chapter)} subtitle={`Chapter ${route.params.chapter} of ${TOTAL_CHAPTERS}`} /> })} />
          <Stack.Screen name="Player" component={PlayerScreen} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
          <Stack.Screen name="ListenChapter" component={ListenChapterScreen} options={({ route }) => ({ title: adhyayaLabel(route.params.chapter), headerTitle: () => <TitleWithSubtitle sanskrit title={adhyayaLabel(route.params.chapter)} subtitle={`Adhyay ${route.params.chapter} of ${TOTAL_CHAPTERS}`} /> })} />
          <Stack.Screen name="Verse" component={VerseScreen} options={({ route }) => ({ title: `${shlokaLabel(route.params.verse)} / ${devanagariNumber(verseCount(route.params.chapter))}` })} />
          <Stack.Screen name="Topic" component={TopicScreen} options={({ route }) => ({ title: getTopic(route.params.topicId)?.title ?? 'Topic' })} />
          <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Search' }} />
          <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
          {OFFLINE_DOWNLOADS ? <Stack.Screen name="Offline" component={OfflineScreen} options={{ title: 'Downloads' }} /> : null}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}
