'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/authStore'
import { authApi, adminApi, User, Window } from '@/lib/api'
import { 
  Settings, LogOut, TrendingUp, ShoppingCart, DollarSign, Store, Users,
  Plus, Edit2, Trash2, RefreshCw, Loader2, BarChart3, Building2
} from 'lucide-react'

export default function AdminPage() {
  const { isAuthenticated, user, initAuth, logout } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'stats' | 'windows' | 'users'>('stats')
  const [showLogin, setShowLogin] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const router = useRouter()

  // 统计数据
  const [stats, setStats] = useState<{
    today_orders_count: number
    today_revenue: number
    window_sales: Array<{
      window_id: number
      window_name: string
      order_count: number
      revenue: number
    }>
  } | null>(null)

  // 窗口数据
  const [windows, setWindows] = useState<Window[]>([])
  
  // 用户数据
  const [users, setUsers] = useState<User[]>([])

  // 加载状态
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  // 弹窗状态
  const [showWindowModal, setShowWindowModal] = useState(false)
  const [showUserModal, setShowUserModal] = useState(false)
  const [editingWindow, setEditingWindow] = useState<Window | null>(null)
  const [editingUser, setEditingUser] = useState<User | null>(null)

  // 表单数据
  const [windowForm, setWindowForm] = useState({ name: '', description: '', location: '' })
  const [userForm, setUserForm] = useState({ username: '', password: '', name: '', role: 'student', window_id: '' })

  useEffect(() => {
    initAuth()
  }, [initAuth])

  useEffect(() => {
    if (isAuthenticated) {
      loadData()
    }
  }, [isAuthenticated, activeTab])

  const loadData = async () => {
    try {
      setLoading(true)
      
      if (activeTab === 'stats') {
        const res = await adminApi.getStats()
        setStats(res.data)
      } else if (activeTab === 'windows') {
        const res = await adminApi.getWindows()
        setWindows(res.data)
      } else if (activeTab === 'users') {
        const res = await adminApi.getUsers()
        setUsers(res.data)
      }
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    try {
      const res = await authApi.login(username, password)
      if (res.data.user.role !== 'admin') {
        setError('该账号不是管理员账号')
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

  // 窗口操作
  const openWindowModal = (window?: Window) => {
    if (window) {
      setEditingWindow(window)
      setWindowForm({
        name: window.Name,
        description: window.Description || '',
        location: window.Location || '',
      })
    } else {
      setEditingWindow(null)
      setWindowForm({ name: '', description: '', location: '' })
    }
    setShowWindowModal(true)
  }

  const handleSaveWindow = async () => {
    if (!windowForm.name.trim()) {
      alert('请输入窗口名称')
      return
    }

    setSubmitting(true)
    try {
      if (editingWindow) {
        await adminApi.updateWindow(editingWindow.ID, windowForm)
      } else {
        await adminApi.createWindow(windowForm)
      }
      setShowWindowModal(false)
      loadData()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteWindow = async (windowId: number) => {
    if (!confirm('确定要删除此窗口吗？')) return
    try {
      await adminApi.deleteWindow(windowId)
      loadData()
    } catch (err: any) {
      alert(err.response?.data?.error || '删除失败')
    }
  }

  // 用户操作
  const openUserModal = (user?: User) => {
    if (user) {
      setEditingUser(user)
      setUserForm({
        username: user.username,
        password: '',
        name: user.name || '',
        role: user.role,
        window_id: user.window_id?.toString() || '',
      })
    } else {
      setEditingUser(null)
      setUserForm({ username: '', password: '', name: '', role: 'student', window_id: '' })
    }
    setShowUserModal(true)
  }

  const handleSaveUser = async () => {
    if (!userForm.username.trim()) {
      alert('请输入用户名')
      return
    }
    if (!editingUser && !userForm.password.trim()) {
      alert('请输入密码')
      return
    }

    setSubmitting(true)
    try {
      const data: any = {
        username: userForm.username,
        name: userForm.name,
        role: userForm.role,
        window_id: userForm.window_id ? parseInt(userForm.window_id) : undefined,
      }
      if (userForm.password) {
        data.password = userForm.password
      }

      if (editingUser) {
        await adminApi.updateUser(editingUser.id, data)
      } else {
        await adminApi.createUser({ ...data, password: data.password || '' })
      }
      setShowUserModal(false)
      loadData()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteUser = async (userId: number) => {
    if (!confirm('确定要删除此用户吗？')) return
    try {
      await adminApi.deleteUser(userId)
      loadData()
    } catch (err: any) {
      alert(err.response?.data?.error || '删除失败')
    }
  }

  const roleMap: Record<string, { text: string; color: string }> = {
    student: { text: '学生', color: 'bg-blue-100 text-blue-600' },
    window: { text: '窗口', color: 'bg-green-100 text-green-600' },
    admin: { text: '管理员', color: 'bg-purple-100 text-purple-600' },
  }

  // 登录弹窗
  if (showLogin || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-white flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-purple-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Settings className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-800">管理后台</h1>
            <p className="text-gray-500 mt-2">请登录管理员账号</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                placeholder="请输入用户名 (默认: admin)"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                placeholder="请输入密码 (默认: admin123)"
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
              className="w-full bg-purple-500 text-white py-3 rounded-lg font-semibold hover:bg-purple-600 transition-colors"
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-500 rounded-xl flex items-center justify-center">
              <Settings className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-800">管理后台</h1>
              <p className="text-sm text-gray-500">欢迎回来，{user?.name || user?.username}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw className="w-5 h-5 text-gray-600" />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-red-500"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Tab 导航 */}
      <div className="bg-white border-b border-gray-200 sticky top-16 z-40">
        <div className="container mx-auto px-4">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveTab('stats')}
              className={`flex items-center gap-2 px-4 py-3 font-medium transition-colors border-b-2 ${
                activeTab === 'stats'
                  ? 'text-purple-600 border-purple-600'
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              }`}
            >
              <BarChart3 className="w-5 h-5" />
              数据统计
            </button>
            <button
              onClick={() => setActiveTab('windows')}
              className={`flex items-center gap-2 px-4 py-3 font-medium transition-colors border-b-2 ${
                activeTab === 'windows'
                  ? 'text-purple-600 border-purple-600'
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              }`}
            >
              <Building2 className="w-5 h-5" />
              窗口管理
            </button>
            <button
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-2 px-4 py-3 font-medium transition-colors border-b-2 ${
                activeTab === 'users'
                  ? 'text-purple-600 border-purple-600'
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              }`}
            >
              <Users className="w-5 h-5" />
              用户管理
            </button>
          </div>
        </div>
      </div>

      {/* 主内容区 */}
      <main className="container mx-auto px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500"></div>
          </div>
        ) : (
          <>
            {/* 数据统计 */}
            {activeTab === 'stats' && (
              <div className="space-y-6">
                {/* 今日数据卡片 */}
                <div className="grid md:grid-cols-3 gap-6">
                  <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500 mb-1">今日订单量</p>
                        <p className="text-3xl font-bold text-gray-800">
                          {stats?.today_orders_count || 0}
                        </p>
                      </div>
                      <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center">
                        <ShoppingCart className="w-7 h-7 text-blue-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500 mb-1">今日营业额</p>
                        <p className="text-3xl font-bold text-gray-800">
                          ¥{(stats?.today_revenue || 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="w-14 h-14 bg-green-100 rounded-xl flex items-center justify-center">
                        <DollarSign className="w-7 h-7 text-green-600" />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-6 border border-gray-100 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-500 mb-1">窗口数量</p>
                        <p className="text-3xl font-bold text-gray-800">
                          {stats?.window_sales?.length || 0}
                        </p>
                      </div>
                      <div className="w-14 h-14 bg-purple-100 rounded-xl flex items-center justify-center">
                        <Store className="w-7 h-7 text-purple-600" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 各窗口销量排行 */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                  <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-purple-600" />
                      各窗口销量排行
                    </h2>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {stats?.window_sales && stats.window_sales.length > 0 ? (
                      stats.window_sales.map((item, idx) => (
                        <div key={item.window_id} className="px-6 py-4 flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                              idx === 0 ? 'bg-yellow-100 text-yellow-600' :
                              idx === 1 ? 'bg-gray-100 text-gray-600' :
                              idx === 2 ? 'bg-orange-100 text-orange-600' :
                              'bg-gray-50 text-gray-500'
                            }`}>
                              {idx + 1}
                            </span>
                            <div>
                              <h3 className="font-medium text-gray-800">{item.window_name}</h3>
                              <p className="text-sm text-gray-500">{item.order_count} 单</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-red-500">¥{item.revenue.toFixed(2)}</p>
                            <p className="text-xs text-gray-400">营业额</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="px-6 py-12 text-center text-gray-500">
                        暂无数据
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 窗口管理 */}
            {activeTab === 'windows' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <p className="text-gray-500">共 {windows.length} 个窗口</p>
                  <button
                    onClick={() => openWindowModal()}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-500 text-white rounded-lg font-medium hover:bg-purple-600 transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                    添加窗口
                  </button>
                </div>

                {windows.length === 0 ? (
                  <div className="text-center py-20 text-gray-500">
                    <Building2 className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="text-lg">暂无窗口</p>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {windows.map((window) => (
                      <div key={window.ID} className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                              <Store className="w-6 h-6 text-gray-500" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-gray-800">{window.Name}</h3>
                              {window.Location && (
                                <p className="text-sm text-gray-500">📍 {window.Location}</p>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        {window.Description && (
                          <p className="text-sm text-gray-500 mb-4 line-clamp-2">
                            {window.Description}
                          </p>
                        )}

                        <div className="flex gap-2">
                          <button
                            onClick={() => openWindowModal(window)}
                            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors text-sm"
                          >
                            <Edit2 className="w-4 h-4" />
                            编辑
                          </button>
                          <button
                            onClick={() => handleDeleteWindow(window.ID)}
                            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors text-sm"
                          >
                            <Trash2 className="w-4 h-4" />
                            删除
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 用户管理 */}
            {activeTab === 'users' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <p className="text-gray-500">共 {users.length} 个用户</p>
                  <button
                    onClick={() => openUserModal()}
                    className="flex items-center gap-2 px-4 py-2 bg-purple-500 text-white rounded-lg font-medium hover:bg-purple-600 transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                    添加用户
                  </button>
                </div>

                {users.length === 0 ? (
                  <div className="text-center py-20 text-gray-500">
                    <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="text-lg">暂无用户</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">用户名</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">姓名</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">角色</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">关联窗口</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">操作</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {users.map((user) => {
                            const roleConfig = roleMap[user.role] || { text: user.role, color: 'bg-gray-100 text-gray-600' }
                            return (
                              <tr key={user.id} className="hover:bg-gray-50">
                                <td className="px-6 py-4 text-sm font-medium text-gray-800">
                                  {user.username}
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-600">
                                  {user.name || '-'}
                                </td>
                                <td className="px-6 py-4">
                                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${roleConfig.color}`}>
                                    {roleConfig.text}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-sm text-gray-600">
                                  {user.window_id ? `窗口 ${user.window_id}` : '-'}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex justify-end gap-2">
                                    <button
                                      onClick={() => openUserModal(user)}
                                      className="text-blue-600 hover:text-blue-800"
                                    >
                                      <Edit2 className="w-4 h-4" />
                                    </button>
                                    {user.role !== 'admin' && (
                                      <button
                                        onClick={() => handleDeleteUser(user.id)}
                                        className="text-red-600 hover:text-red-800"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* 窗口弹窗 */}
      {showWindowModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-6">
              {editingWindow ? '编辑窗口' : '添加窗口'}
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">窗口名称 *</label>
                <input
                  type="text"
                  value={windowForm.name}
                  onChange={(e) => setWindowForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  placeholder="请输入窗口名称"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                <textarea
                  value={windowForm.description}
                  onChange={(e) => setWindowForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none resize-none"
                  placeholder="请输入窗口描述"
                  rows={3}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">位置</label>
                <input
                  type="text"
                  value={windowForm.location}
                  onChange={(e) => setWindowForm(prev => ({ ...prev, location: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  placeholder="如：一楼食堂东侧"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowWindowModal(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSaveWindow}
                disabled={submitting}
                className="flex-1 px-4 py-2.5 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingWindow ? '保存' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 用户弹窗 */}
      {showUserModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6 max-h-screen overflow-y-auto">
            <h2 className="text-xl font-bold text-gray-800 mb-6">
              {editingUser ? '编辑用户' : '添加用户'}
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">用户名 *</label>
                <input
                  type="text"
                  value={userForm.username}
                  onChange={(e) => setUserForm(prev => ({ ...prev, username: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  placeholder="请输入用户名"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  密码 {editingUser ? '(留空不修改)' : '*'}
                </label>
                <input
                  type="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  placeholder="请输入密码"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">姓名</label>
                <input
                  type="text"
                  value={userForm.name}
                  onChange={(e) => setUserForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  placeholder="请输入姓名"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">角色 *</label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                >
                  <option value="student">学生</option>
                  <option value="window">窗口</option>
                  <option value="admin">管理员</option>
                </select>
              </div>
              {userForm.role === 'window' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">关联窗口</label>
                  <select
                    value={userForm.window_id}
                    onChange={(e) => setUserForm(prev => ({ ...prev, window_id: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                  >
                    <option value="">请选择窗口</option>
                    {windows.map(w => (
                      <option key={w.ID} value={w.ID}>{w.Name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowUserModal(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSaveUser}
                disabled={submitting}
                className="flex-1 px-4 py-2.5 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingUser ? '保存' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
