'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Order, studentApi } from '@/lib/api'
import { ArrowLeft, Clock, CheckCircle, ChefHat, ShoppingBag, Bell } from 'lucide-react'

const statusConfig: Record<string, { 
  text: string 
  step: number 
  color: string 
  bgColor: string
  icon: React.ReactNode
}> = {
  pending: { 
    text: '待处理', 
    step: 0, 
    color: 'text-gray-600', 
    bgColor: 'bg-gray-100',
    icon: <Clock className="w-5 h-5" />
  },
  preparing: { 
    text: '备餐中', 
    step: 1, 
    color: 'text-blue-600', 
    bgColor: 'bg-blue-100',
    icon: <ChefHat className="w-5 h-5" />
  },
  ready: { 
    text: '可取餐', 
    step: 2, 
    color: 'text-green-600', 
    bgColor: 'bg-green-100',
    icon: <Bell className="w-5 h-5" />
  },
  completed: { 
    text: '已完成', 
    step: 3, 
    color: 'text-gray-400', 
    bgColor: 'bg-gray-50',
    icon: <CheckCircle className="w-5 h-5" />
  },
}

const steps = [
  { key: 'pending', text: '待处理', icon: <Clock className="w-5 h-5" /> },
  { key: 'preparing', text: '备餐中', icon: <ChefHat className="w-5 h-5" /> },
  { key: 'ready', text: '可取餐', icon: <Bell className="w-5 h-5" /> },
  { key: 'completed', text: '已完成', icon: <CheckCircle className="w-5 h-5" /> },
]

export default function OrderDetailPage() {
  const params = useParams()
  const router = useRouter()
  const orderId = params.id ? Number(params.id) : 0
  
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [wsConnected, setWsConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null)
  const reconnectCountRef = useRef(0)
  const maxReconnectAttempts = 10 // 最大重连次数

  // 使用 useRef 保存 orderId，避免闭包问题
  const orderIdRef = useRef(orderId)
  useEffect(() => {
    orderIdRef.current = orderId
  }, [orderId])

  useEffect(() => {
    if (orderId) {
      loadOrder()
      connectWebSocket()
    }

    return () => {
      // 组件卸载时清理
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current)
        reconnectTimerRef.current = null
      }
    }
  }, [orderId])

  const loadOrder = async () => {
    try {
      setLoading(true)
      const res = await studentApi.getOrder(orderIdRef.current)
      setOrder(res.data)
    } catch (err) {
      console.error('Failed to load order:', err)
    } finally {
      setLoading(false)
    }
  }

  const connectWebSocket = () => {
    // 如果已有连接且是打开状态，不重新连接
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return
    }

    // 获取 WebSocket 服务器地址
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const wsUrl = `${protocol}//${host}/ws/${orderIdRef.current}`

    try {
      // 关闭旧连接
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }

      console.log(`Connecting WebSocket: ${wsUrl}`)
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        console.log('WebSocket connected')
        setWsConnected(true)
        reconnectCountRef.current = 0 // 连接成功，重置重连计数
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          console.log('WebSocket message received:', data)
          if (data.type === 'order_update') {
            // 订单状态更新
            console.log('Order update received:', data.data)
            // 重新加载订单信息
            loadOrder()
          }
        } catch (e) {
          console.error('Failed to parse WebSocket message:', e)
        }
      }

      ws.onclose = (event) => {
        console.log('WebSocket disconnected, code:', event.code, 'reason:', event.reason)
        setWsConnected(false)
        
        // 只在页面未卸载时才重连
        if (reconnectCountRef.current < maxReconnectAttempts) {
          reconnectCountRef.current++
          const delay = Math.min(1000 * reconnectCountRef.current, 5000) // 递增延迟，最大5秒
          console.log(`Attempting to reconnect (${reconnectCountRef.current}/${maxReconnectAttempts}) in ${delay}ms...`)
          
          // 清除之前的定时器
          if (reconnectTimerRef.current) {
            clearTimeout(reconnectTimerRef.current)
          }
          
          reconnectTimerRef.current = setTimeout(() => {
            // 再次检查是否需要重连
            if (wsRef.current?.readyState !== WebSocket.OPEN) {
              connectWebSocket()
            }
          }, delay)
        } else {
          console.log('Max reconnect attempts reached')
        }
      }

      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
      }
    } catch (err) {
      console.error('Failed to connect WebSocket:', err)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">订单不存在</p>
          <button
            onClick={() => router.push('/student/orders')}
            className="text-blue-500 hover:text-blue-600"
          >
            返回订单列表
          </button>
        </div>
      </div>
    )
  }

  const config = statusConfig[order.Status] || statusConfig.pending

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
          <h1 className="text-lg font-bold text-gray-800">订单详情</h1>
          
          {/* WebSocket 连接状态 */}
          {wsConnected && (
            <div className="ml-auto flex items-center gap-1 text-xs text-green-500">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              实时更新中
            </div>
          )}
        </div>
      </header>

      {/* 订单状态 */}
      <div className="bg-white py-6 border-b border-gray-100">
        <div className="container mx-auto px-4">
          {/* 当前状态 */}
          <div className="text-center mb-8">
            <div className={`inline-flex items-center gap-3 px-6 py-3 rounded-full ${config.bgColor} ${config.color}`}>
              {config.icon}
              <span className="text-lg font-semibold">{config.text}</span>
            </div>
          </div>

          {/* 进度条 */}
          <div className="flex items-center justify-between max-w-lg mx-auto">
            {steps.map((step, idx) => {
              const isActive = idx <= config.step
              const isCurrent = idx === config.step
              
              return (
                <div key={step.key} className="flex flex-col items-center relative">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                      isActive
                        ? isCurrent
                          ? 'bg-blue-500 text-white scale-110'
                          : 'bg-green-500 text-white'
                        : 'bg-gray-200 text-gray-400'
                    }`}
                  >
                    {step.icon}
                  </div>
                  <span className={`text-xs mt-2 ${isActive ? 'text-gray-700' : 'text-gray-400'}`}>
                    {step.text}
                  </span>
                  
                  {/* 连接线 */}
                  {idx < steps.length - 1 && (
                    <div className="absolute top-5 left-1/2 w-full h-0.5">
                      <div
                        className={`h-full ${idx < config.step ? 'bg-green-500' : 'bg-gray-200'}`}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 订单详情 */}
      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* 订单信息 */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-blue-500" />
            订单信息
          </h2>
          
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">订单号</span>
              <span className="text-gray-800 font-mono">{order.OrderNo}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">下单时间</span>
              <span className="text-gray-800">{formatDate(order.CreatedAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">窗口</span>
              <span className="text-gray-800">{order.Window?.Name || '-'}</span>
            </div>
            {order.Remark && (
              <div className="flex justify-between">
                <span className="text-gray-500">备注</span>
                <span className="text-gray-800">{order.Remark}</span>
              </div>
            )}
          </div>
        </div>

        {/* 订单商品 */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-blue-500" />
            商品详情
          </h2>
          
          <div className="space-y-4">
            {order.Items?.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
                <div className="flex-1">
                  <h3 className="text-gray-800 font-medium">{item.DishName}</h3>
                  <p className="text-sm text-gray-500">
                    单价: ¥{item.Price} × {item.Quantity}
                  </p>
                </div>
                <span className="text-gray-800 font-semibold">
                  ¥{item.Subtotal.toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          {/* 总价 */}
          <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
            <span className="text-gray-600">合计</span>
            <span className="text-2xl font-bold text-red-500">
              ¥{order.TotalAmount.toFixed(2)}
            </span>
          </div>
        </div>

        {/* 操作按钮 */}
        {order.Status === 'ready' && (
          <div className="bg-green-50 rounded-xl p-6 border border-green-200">
            <div className="flex items-center gap-3 mb-4">
              <Bell className="w-8 h-8 text-green-500" />
              <div>
                <h3 className="text-green-700 font-semibold text-lg">您的订单已准备好</h3>
                <p className="text-green-600 text-sm">请前往 {order.Window?.Name || '窗口'} 取餐</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
