import { useNavigation } from '@react-navigation/native';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type TabParamList = {
  Home: undefined;
  Read: undefined;
  Listen: undefined;
  Explore: undefined;
  Saved: { tab?: 'bookmarks' | 'notes' } | undefined;
};

export type RootStackParamList = {
  Welcome: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Chapter: { chapter: number };
  Verse: { chapter: number; verse: number };
  ListenChapter: { chapter: number };
  Player: { chapter: number; verse: number };
  Topic: { topicId: string };
  Search: undefined;
  Settings: undefined;
  Offline: undefined;
};

export type RootNav = NativeStackNavigationProp<RootStackParamList>;

/** Navigation prop typed against the root stack (tabs are nested inside it). */
export function useRootNav(): RootNav {
  return useNavigation<RootNav>();
}
