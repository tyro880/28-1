'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/authStore'
import { authApi, Order, windowAdminApi } from '@/lib/api'
import { Store, ClipboardList, Package, LogOut, ChefHat, Bell, Loader2, RefreshCw } from 'lucide-react'

const statusMap: Record<string, { text: string; color: string; bgColor: string }> = {
  pending: { text: '待处理', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  preparing: { text: '备餐中', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  ready: { text: '可取餐', color: 'text-green-600', bgColor: 'bg-green-100' },
  completed: { text: '已完成', color: 'text-gray-400', bgColor: 'bg-gray-50' },
}

export default function WindowPage() {
  const { isAuthenticated, user, initAuth, logout } = useAuthStore()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [showLogin, setShowLogin] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'pending' | 'all'>('pending')
  const [processingOrder, setProcessingOrder] = useState<number | null>(null)
  const router = useRouter()

  useEffect(() => {
    initAuth()
  }, [initAuth])

  useEffect(() => {
    if (isAuthenticated) {
      loadOrders()
    }
  }, [isAuthenticated, activeTab])

  const loadOrders = async () => {
    try {
      setLoading(true)
      const status = activeTab === 'pending' ? 'pending,preparing' : undefined
      const res = await windowAdminApi.getOrders(status)
      setOrders(res.data)
    } catch (err) {
      console.error('Failed to load orders:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    try {
      const res = await authApi.login(username, password)
      if (res.data.user.role !== 'window') {
        setError('该账号不是窗口账号')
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

  // 标记为备餐中
  const handlePrepare = async (orderId: number) => {
    setProcessingOrder(orderId)
    try {
      await windowAdminApi.prepareOrder(orderId)
      await loadOrders()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    } finally {
      setProcessingOrder(null)
    }
  }

  // 标记为可取餐
  const handleReady = async (orderId: number) => {
    setProcessingOrder(orderId)
    try {
      await windowAdminApi.readyForPickup(orderId)
      await loadOrders()
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    } finally {
      setProcessingOrder(null)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  // 登录弹窗
  if (showLogin || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-white flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-green-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Store className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-800">窗口端登录</h1>
            <p className="text-gray-500 mt-2">登录后管理订单和库存</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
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
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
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
              className="w-full bg-green-500 text-white py-3 rounded-lg font-semibold hover:bg-green-600 transition-colors"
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

  // 待处理订单
  const pendingOrders = orders.filter(o => o.Status === 'pending')
  const preparingOrders = orders.filter(o => o.Status === 'preparing')
  const otherOrders = orders.filter(o => o.Status !== 'pending' && o.Status !== 'preparing')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-800">窗口管理</h1>
              <p className="text-sm text-gray-500">欢迎回来，{user?.name || user?.username}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadOrders}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw className="w-5 h-5 text-gray-600" />
            </button>
            <button
              onClick={() => router.push('/window/inventory')}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Package className="w-5 h-5" />
              <span className="hidden sm:inline">库存管理</span>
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

      {/* 订单统计 */}
      <div className="container mx-auto px-4 py-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-gray-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-800">{pendingOrders.length}</p>
                <p className="text-xs text-gray-500">待处理</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <ChefHat className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-600">{preparingOrders.length}</p>
                <p className="text-xs text-gray-500">备餐中</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <Bell className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">
                  {orders.filter(o => o.Status === 'ready').length}
                </p>
                <p className="text-xs text-gray-500">可取餐</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-50 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-gray-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-400">
                  {orders.filter(o => o.Status === 'completed').length}
                </p>
                <p className="text-xs text-gray-500">已完成</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 订单列表 */}
      <main className="container mx-auto px-4 py-4">
        {/* Tab 切换 */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'pending'
                ? 'bg-green-500 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            待处理 ({pendingOrders.length + preparingOrders.length})
          </button>
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'all'
                ? 'bg-green-500 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            全部订单 ({orders.length})
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 待处理订单 */}
            {activeTab === 'pending' && (
              <>
                {pendingOrders.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-500 mb-3 px-1">待处理 ({pendingOrders.length})</h3>
                    <div className="space-y-3">
                      {pendingOrders.map((order) => (
                        <OrderCard
                          key={order.ID}
                          order={order}
                          onPrepare={handlePrepare}
                          onReady={handleReady}
                          isProcessing={processingOrder === order.ID}
                          formatDate={formatDate}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {preparingOrders.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-blue-600 mb-3 px-1">备餐中 ({preparingOrders.length})</h3>
                    <div className="space-y-3">
                      {preparingOrders.map((order) => (
                        <OrderCard
                          key={order.ID}
                          order={order}
                          onPrepare={handlePrepare}
                          onReady={handleReady}
                          isProcessing={processingOrder === order.ID}
                          formatDate={formatDate}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {pendingOrders.length === 0 && preparingOrders.length === 0 && (
                  <div className="text-center py-20 text-gray-500">
                    <ClipboardList className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="text-lg">暂无待处理订单</p>
                  </div>
                )}
              </>
            )}

            {/* 全部订单 */}
            {activeTab === 'all' && (
              <>
                {orders.length === 0 ? (
                  <div className="text-center py-20 text-gray-500">
                    <ClipboardList className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p className="text-lg">暂无订单</p>
                  </div>
                ) : (
                  orders.map((order) => (
                    <OrderCard
                      key={order.ID}
                      order={order}
                      onPrepare={handlePrepare}
                      onReady={handleReady}
                      isProcessing={processingOrder === order.ID}
                      formatDate={formatDate}
                    />
                  ))
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

function OrderCard({ 
  order, 
  onPrepare, 
  onReady, 
  isProcessing,
  formatDate 
}: {
  order: Order
  onPrepare: (id: number) => void
  onReady: (id: number) => void
  isProcessing: boolean
  formatDate: (date: string) => string
}) {
  const status = statusMap[order.Status] || statusMap.pending

  return (
    <div className="bg-white rounded-xl shadow-sm p-5 border border-gray-100">
      {/* 订单头部 */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">#{order.OrderNo}</span>
          <span className="text-xs text-gray-400">{formatDate(order.CreatedAt)}</span>
        </div>
        <span className={`text-xs px-3 py-1 rounded-full font-medium ${status.bgColor} ${status.color}`}>
          {status.text}
        </span>
      </div>

      {/* 学生信息 */}
      <div className="flex items-center gap-2 mb-3 text-sm text-gray-600">
        <span className="font-medium">顾客: {order.Student?.name || order.Student?.username || '未知'}</span>
      </div>

      {/* 订单商品 */}
      <div className="mb-4">
        <div className="flex flex-wrap gap-2">
          {order.Items?.map((item, idx) => (
            <span key={idx} className="text-sm bg-gray-50 px-3 py-1.5 rounded-lg text-gray-700">
              {item.DishName} × {item.Quantity}
            </span>
          ))}
        </div>
        {order.Remark && (
          <p className="text-xs text-gray-500 mt-2 bg-yellow-50 px-3 py-1.5 rounded-lg">
            备注: {order.Remark}
          </p>
        )}
      </div>

      {/* 订单底部 */}
      <div className="flex items-center justify-between pt-3 border-t border-gray-100">
        <span className="text-lg font-bold text-red-500">
          ¥{order.TotalAmount.toFixed(2)}
        </span>

        {/* 操作按钮 */}
        <div className="flex gap-2">
          {order.Status === 'pending' && (
            <button
              onClick={() => onPrepare(order.ID)}
              disabled={isProcessing}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg font-medium hover:bg-blue-600 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ChefHat className="w-4 h-4" />
              )}
              开始备餐
            </button>
          )}
          {order.Status === 'preparing' && (
            <button
              onClick={() => onReady(order.ID)}
              disabled={isProcessing}
              className="px-4 py-2 bg-green-500 text-white rounded-lg font-medium hover:bg-green-600 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
              通知取餐
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

import { CheckCircle } from 'lucide-react'
