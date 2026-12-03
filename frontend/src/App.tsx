import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { ConfirmEmailPage } from './pages/ConfirmEmailPage'
import { DecksPage } from './pages/DecksPage'
import { NewsPage } from './pages/NewsPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { FriendsPage } from './pages/FriendsPage'
import { GamePage } from './pages/GamePage'
import { HistoryPage } from './pages/HistoryPage'
import { HomePage } from './pages/HomePage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PlayPage } from './pages/PlayPage'
import { ProfilePage } from './pages/ProfilePage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { RulesPage } from './pages/RulesPage'
import { SettingsPage } from './pages/SettingsPage'
import { ShopPage } from './pages/ShopPage'
import { UserProfilePage } from './pages/UserProfilePage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {/* ссылка из письма */}
      <Route path="/verify" element={<VerifyEmailPage />} />
      {/* сброс пароля */}
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      {/* смена почты, ссылка из письма */}
      <Route path="/confirm-email" element={<ConfirmEmailPage />} />

      {/* дальше только после входа */}
      <Route element={<ProtectedRoute />}>
        {/* стол без шапки, выход через меню стола */}
        <Route path="/game" element={<GamePage />} />
        <Route path="/watch/:id" element={<GamePage watch />} />
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/play" element={<PlayPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/:username" element={<UserProfilePage />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/rules" element={<RulesPage />} />
          <Route path="/decks" element={<DecksPage />} />
          <Route path="/news" element={<NewsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
