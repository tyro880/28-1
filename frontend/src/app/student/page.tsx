'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/authStore'
import { authApi, Window, windowApi } from '@/lib/api'
import { Store, Utensils, ShoppingCart, ClipboardList, LogOut, User } from 'lucide-react'

export default function StudentPage() {
  const { isAuthenticated, user, initAuth, logout } = useAuthStore()
  const [windows, setWindows] = useState<Window[]>([])
  const [loading, setLoading] = useState(true)
  const [showLogin, setShowLogin] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const router = useRouter()

  useEffect(() => {
    initAuth()
  }, [initAuth])

  useEffect(() => {
    if (isAuthenticated) {
      loadWindows()
    }
  }, [isAuthenticated])

  const loadWindows = async () => {
    try {
      setLoading(true)
      const res = await windowApi.getAll()
      setWindows(res.data)
    } catch (err) {
      console.error('Failed to load windows:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    try {
      const res = await authApi.login(username, password)
      if (res.data.user.role !== 'student') {
        setError('该账号不是学生账号')
        return
      }
      useAuthStore.getState().setUser(res.data.user, res.data.token)
      setShowLogin(false)
    } catch (err: any) {
      setError(err.response?.data?.error || '登录失败')
    }
  }

  const handleLogout = () => {
    logout()
    setShowLogin(false)
  }

  // 登录弹窗
  if (showLogin || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Utensils className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-800">学生端登录</h1>
            <p className="text-gray-500 mt-2">登录后即可在线点餐</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                placeholder="请输入用户名"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                placeholder="请输入密码"
                required
              />
            </div>

            {error && (
              <div className="text-red-500 text-sm bg-red-50 px-4 py-2 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-blue-500 text-white py-3 rounded-lg font-semibold hover:bg-blue-600 transition-colors"
            >
              登录
            </button>
          </form>

          <button
            onClick={() => router.push('/')}
            className="w-full mt-4 text-gray-500 hover:text-gray-700 text-sm"
          >
            返回首页
          </button>
        </div>
      </div>
    )
  }

  // 主界面
  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
              <Utensils className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-800">在线点餐</h1>
              <p className="text-sm text-gray-500">欢迎回来，{user?.name || user?.username}</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/student/cart')}
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ShoppingCart className="w-6 h-6 text-gray-600" />
            </button>
            <button
              onClick={() => router.push('/student/orders')}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ClipboardList className="w-6 h-6 text-gray-600" />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-red-500"
            >
              <LogOut className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* 主内容区 */}
      <main className="container mx-auto px-4 py-8">
        <h2 className="text-xl font-bold text-gray-800 mb-6">选择窗口</h2>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          </div>
        ) : windows.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <Store className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p>暂无窗口</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {windows.map((window) => (
              <button
                key={window.ID}
                onClick={() => router.push(`/student/window/${window.ID}`)}
                className="bg-white rounded-xl shadow-sm hover:shadow-md transition-all p-6 text-left border border-gray-100 hover:border-blue-200"
              >
                <div className="w-full h-32 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg mb-4 flex items-center justify-center">
                  <Store className="w-12 h-12 text-gray-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-800 mb-2">{window.Name}</h3>
                {window.Description && (
                  <p className="text-gray-500 text-sm mb-2">{window.Description}</p>
                )}
                {window.Location && (
                  <p className="text-gray-400 text-sm flex items-center gap-1">
                    <span>📍</span> {window.Location}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
