'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Order, studentApi } from '@/lib/api'
import { ArrowLeft, ClipboardList, ChevronRight } from 'lucide-react'

const statusMap: Record<string, { text: string; color: string; bgColor: string }> = {
  pending: { text: '待处理', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  preparing: { text: '备餐中', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  ready: { text: '可取餐', color: 'text-green-600', bgColor: 'bg-green-100' },
  completed: { text: '已完成', color: 'text-gray-400', bgColor: 'bg-gray-50' },
}

export default function OrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  useEffect(() => {
    loadOrders()
  }, [])

  const loadOrders = async (isLoadMore = false) => {
    try {
      if (isLoadMore) {
        setLoadingMore(true)
      } else {
        setLoading(true)
      }
      
      const currentPage = isLoadMore ? page + 1 : 1
      const res = await studentApi.getOrders(currentPage, 10)
      
      const newOrders = res.data.orders || []
      if (isLoadMore) {
        setOrders(prev => [...prev, ...newOrders])
      } else {
        setOrders(newOrders)
      }
      
      setPage(currentPage)
      setHasMore(newOrders.length > 0 && (currentPage < res.data.total_pages))
    } catch (err) {
      console.error('Failed to load orders:', err)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-6 h-6 text-gray-600" />
          </button>
          <h1 className="text-lg font-bold text-gray-800">我的订单</h1>
        </div>
      </header>

      {/* 订单列表 */}
      <main className="container mx-auto px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <ClipboardList className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">暂无订单</p>
            <button
              onClick={() => router.push('/student')}
              className="mt-4 text-blue-500 hover:text-blue-600"
            >
              去点餐
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const status = statusMap[order.Status] || statusMap.pending
              return (
                <button
                  key={order.ID}
                  onClick={() => router.push(`/student/orders/${order.ID}`)}
                  className="w-full bg-white rounded-xl shadow-sm p-4 text-left border border-gray-100 hover:shadow-md transition-shadow"
                >
                  {/* 订单头部 */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-gray-500">订单号: {order.OrderNo}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-1 rounded-full ${status.bgColor} ${status.color}`}>
                        {status.text}
                      </span>
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    </div>
                  </div>

                  {/* 订单内容 */}
                  <div className="mb-3">
                    <div className="flex flex-wrap gap-2">
                      {order.Items?.slice(0, 3).map((item, idx) => (
                        <span key={idx} className="text-sm text-gray-600 bg-gray-50 px-2 py-1 rounded">
                          {item.DishName} x{item.Quantity}
                        </span>
                      ))}
                      {order.Items && order.Items.length > 3 && (
                        <span className="text-sm text-gray-400">
                          等 {order.Items.length} 件
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 订单底部 */}
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <span className="text-sm text-gray-400">
                      {formatDate(order.CreatedAt)}
                    </span>
                    <span className="text-base font-bold text-red-500">
                      ¥{order.TotalAmount.toFixed(2)}
                    </span>
                  </div>
                </button>
              )
            })}

            {/* 加载更多 */}
            {hasMore && (
              <button
                onClick={() => loadOrders(true)}
                disabled={loadingMore}
                className="w-full py-3 text-center text-sm text-gray-500 hover:text-gray-700"
              >
                {loadingMore ? '加载中...' : '加载更多'}
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
