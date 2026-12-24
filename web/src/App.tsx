import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppProvider } from './context/AppContext.tsx'
import Layout from './components/Layout.tsx'
import { Skeleton } from './components/ui.tsx'
import HomePage from './pages/HomePage.tsx'
import ReadPage from './pages/ReadPage.tsx'
import ChapterPage from './pages/ChapterPage.tsx'
import VersePage from './pages/VersePage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import WelcomePage, { FirstLaunchGate } from './pages/WelcomePage.tsx'

// Less frequently used screens are loaded on demand.
const SavedPage = lazy(() => import('./pages/SavedPage.tsx'))
const SearchPage = lazy(() => import('./pages/SearchPage.tsx'))
const SettingsPage = lazy(() => import('./pages/SettingsPage.tsx'))
const PlayerPage = lazy(() => import('./pages/PlayerPage.tsx'))
const ListenIndexPage = lazy(() => import('./pages/ListenPages.tsx').then((m) => ({ default: m.ListenIndexPage })))
const ListenChapterPage = lazy(() => import('./pages/ListenPages.tsx').then((m) => ({ default: m.ListenChapterPage })))
const OfflinePage = lazy(() => import('./pages/OfflinePage.tsx'))
const ExplorePage = lazy(() => import('./pages/ExplorePages.tsx').then((m) => ({ default: m.ExplorePage })))
const TopicPage = lazy(() => import('./pages/ExplorePages.tsx').then((m) => ({ default: m.TopicPage })))

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<FirstLaunchGate><HomePage /></FirstLaunchGate>} />
              <Route path="welcome" element={<WelcomePage />} />
              <Route path="player/:chapterNumber/:verseNumber" element={<PlayerPage />} />
              <Route path="read" element={<ReadPage />} />
              <Route path="chapter/:chapterNumber" element={<ChapterPage />} />
              <Route path="verse/:chapterNumber/:verseNumber" element={<VersePage />} />
              <Route path="listen" element={<ListenIndexPage />} />
              <Route path="listen/:chapterNumber" element={<ListenChapterPage />} />
              <Route path="explore" element={<ExplorePage />} />
              <Route path="explore/:topicId" element={<TopicPage />} />
              <Route path="saved" element={<SavedPage />} />
              <Route path="saved/:tab" element={<SavedPage />} />
              <Route path="search" element={<SearchPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="offline" element={<OfflinePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </AppProvider>
    </BrowserRouter>
  )
}
