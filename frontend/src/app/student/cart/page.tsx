'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CartItem, studentApi } from '@/lib/api'
import { ArrowLeft, Plus, Minus, Trash2, ShoppingCart, Loader2 } from 'lucide-react'

export default function CartPage() {
  const router = useRouter()
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [loading, setLoading] = useState(true)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [remark, setRemark] = useState('')
  const [showCheckoutSuccess, setShowCheckoutSuccess] = useState(false)
  const [lastOrderId, setLastOrderId] = useState<number | null>(null)

  useEffect(() => {
    loadCart()
  }, [])

  const loadCart = async () => {
    try {
      setLoading(true)
      const res = await studentApi.getCart()
      setCartItems(res.data)
    } catch (err) {
      console.error('Failed to load cart:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateQuantity = async (item: CartItem, change: number) => {
    const newQuantity = item.Quantity + change
    
    if (newQuantity <= 0) {
      // 删除
      try {
        await studentApi.removeFromCart(item.ID)
        setCartItems(prev => prev.filter(i => i.ID !== item.ID))
      } catch (err) {
        console.error('Failed to remove:', err)
      }
    } else {
      // 更新
      try {
        await studentApi.updateCartItem(item.ID, newQuantity)
        setCartItems(prev => prev.map(i => 
          i.ID === item.ID ? { ...i, Quantity: newQuantity } : i
        ))
      } catch (err) {
        console.error('Failed to update:', err)
      }
    }
  }

  const handleRemoveItem = async (item: CartItem) => {
    try {
      await studentApi.removeFromCart(item.ID)
      setCartItems(prev => prev.filter(i => i.ID !== item.ID))
    } catch (err) {
      console.error('Failed to remove:', err)
    }
  }

  const handleCheckout = async () => {
    if (cartItems.length === 0) return
    
    setCheckoutLoading(true)
    try {
      const res = await studentApi.checkout(remark || undefined)
      setLastOrderId(res.data.order_id)
      setShowCheckoutSuccess(true)
      setCartItems([])
    } catch (err: any) {
      console.error('Failed to checkout:', err)
      alert(err.response?.data?.error || '下单失败')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const totalAmount = cartItems.reduce((sum, item) => sum + (item.Dish.Price * item.Quantity), 0)
  const totalQuantity = cartItems.reduce((sum, item) => sum + item.Quantity, 0)

  // 下单成功弹窗
  if (showCheckoutSuccess) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShoppingCart className="w-10 h-10 text-green-500" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">下单成功</h2>
          <p className="text-gray-500 mb-8">您的订单已提交，请等待备餐</p>
          
          <div className="space-y-4">
            <button
              onClick={() => {
                if (lastOrderId) {
                  router.push(`/student/orders/${lastOrderId}`)
                } else {
                  router.push('/student/orders')
                }
              }}
              className="w-full bg-blue-500 text-white py-3 rounded-lg font-semibold hover:bg-blue-600 transition-colors"
            >
              查看订单
            </button>
            <button
              onClick={() => router.push('/student')}
              className="w-full text-gray-500 hover:text-gray-700 py-2"
            >
              返回首页
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-6 h-6 text-gray-600" />
          </button>
          <h1 className="text-lg font-bold text-gray-800">购物车</h1>
        </div>
      </header>

      {/* 购物车列表 */}
      <main className="container mx-auto px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          </div>
        ) : cartItems.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <ShoppingCart className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">购物车是空的</p>
            <button
              onClick={() => router.push('/student')}
              className="mt-4 text-blue-500 hover:text-blue-600"
            >
              去逛逛
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {cartItems.map((item) => (
              <div
                key={item.ID}
                className="bg-white rounded-xl shadow-sm p-4 flex gap-4 border border-gray-100"
              >
                {/* 菜品图片 */}
                <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg flex-shrink-0 flex items-center justify-center">
                  <span className="text-2xl">🍽️</span>
                </div>

                {/* 菜品信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-gray-800 truncate">
                      {item.Dish.Name}
                    </h3>
                    <button
                      onClick={() => handleRemoveItem(item)}
                      className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-lg font-bold text-red-500">
                      ¥{(item.Dish.Price * item.Quantity).toFixed(2)}
                    </span>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => handleUpdateQuantity(item, -1)}
                        className="w-7 h-7 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors"
                      >
                        <Minus className="w-4 h-4 text-gray-600" />
                      </button>
                      <span className="text-base font-semibold w-6 text-center">
                        {item.Quantity}
                      </span>
                      <button
                        onClick={() => handleUpdateQuantity(item, 1)}
                        disabled={item.Quantity >= item.Dish.Stock}
                        className="w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4 text-white" />
                      </button>
                    </div>
                  </div>
                  
                  <p className="text-xs text-gray-400 mt-1">
                    单价: ¥{item.Dish.Price} / 库存: {item.Dish.Stock}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* 底部结算栏 */}
      {cartItems.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg">
          <div className="container mx-auto px-4 py-4">
            {/* 备注 */}
            <div className="mb-4">
              <input
                type="text"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="备注（选填）：口味偏好、忌口等"
                className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm text-gray-500">共 {totalQuantity} 件</span>
                <span className="text-xl font-bold text-red-500 ml-4">
                  ¥{totalAmount.toFixed(2)}
                </span>
              </div>
              <button
                onClick={handleCheckout}
                disabled={checkoutLoading}
                className="bg-blue-500 text-white px-8 py-2.5 rounded-full font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {checkoutLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    下单中...
                  </>
                ) : (
                  '去结算'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
