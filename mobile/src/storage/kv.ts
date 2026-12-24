import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KeyValueStore } from '@shared/storage.ts';

/** AsyncStorage adapter for small data (settings, bookmarks, notes, progress, caches). */
export function createAsyncStorageKV(): KeyValueStore {
  return {
    getItem: (key) => AsyncStorage.getItem(key),
    setItem: (key, value) => AsyncStorage.setItem(key, value),
    removeItem: (key) => AsyncStorage.removeItem(key),
    getAllKeys: async () => [...(await AsyncStorage.getAllKeys())],
  };
}
