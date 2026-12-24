import { REMINDER_BODY, REMINDER_TITLE } from '@shared/reminders.ts'

export type WebNotificationSupport = 'unsupported' | 'denied' | 'default' | 'granted'

export function webNotificationSupport(): WebNotificationSupport {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

/** Ask for permission (must be called from a user gesture). */
export async function requestWebNotificationPermission(): Promise<WebNotificationSupport> {
  if (webNotificationSupport() === 'unsupported') return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export async function showDailyReminder(url: string, onClick: () => void): Promise<boolean> {
  if (webNotificationSupport() !== 'granted') return false
  try {
    // Prefer the service worker (works when the tab is in the background).
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) {
      await reg.showNotification(REMINDER_TITLE, { body: REMINDER_BODY, icon: '/icon-192.png', tag: 'daily-shloka', data: { url } })
      return true
    }
  } catch {
    /* fall through to the page-level notification */
  }
  try {
    const n = new Notification(REMINDER_TITLE, { body: REMINDER_BODY, icon: '/icon-192.png', tag: 'daily-shloka' })
    n.onclick = () => {
      window.focus()
      onClick()
      n.close()
    }
    return true
  } catch {
    return false
  }
}
