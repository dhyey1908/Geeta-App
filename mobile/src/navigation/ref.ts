import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types.ts';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Run `action` once the navigator has mounted (notification taps can arrive during a cold start). */
export function whenNavigationReady(action: () => void, attempts = 20): void {
  if (navigationRef.isReady()) return action();
  if (attempts <= 0) return;
  setTimeout(() => whenNavigationReady(action, attempts - 1), 250);
}
