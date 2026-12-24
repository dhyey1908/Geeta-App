import { Anchor, Briefcase, CalendarCheck, Compass, Flame, GitBranch, Heart, Leaf, Link2, Scale, Shield, Smile, Sparkles, Sprout, Sun, Trophy, Users, Wind, BookOpen } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// Topic icons are referenced by name in shared/topics.ts so topics can be added without touching UI code.
const ICONS: Record<string, LucideIcon> = {
  flame: Flame,
  shield: Shield,
  wind: Wind,
  sprout: Sprout,
  scale: Scale,
  link: Link2,
  sun: Sun,
  leaf: Leaf,
  'book-open': BookOpen,
  heart: Heart,
  'calendar-check': CalendarCheck,
  trophy: Trophy,
  'git-branch': GitBranch,
  users: Users,
  briefcase: Briefcase,
  compass: Compass,
  anchor: Anchor,
  smile: Smile,
}

export function TopicIcon({ name, size = 22, className }: { name: string; size?: number; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles
  return <Icon size={size} className={className} aria-hidden />
}
