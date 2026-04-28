'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Dish, studentApi, windowApi } from '@/lib/api'
import { ArrowLeft, Plus, Minus, ShoppingCart, Check } from 'lucide-react'

export default function WindowDishesPage() {
  const params = useParams()
  const router = useRouter()
  const windowId = params.id ? Number(params.id) : 0
  
  const [dishes, setDishes] = useState<Dish[]>([])
  const [windowName, setWindowName] = useState('')
  const [loading, setLoading] = useState(true)
  const [cartCounts, setCartCounts] = useState<Record<number, number>>({})
  const [addingToCart, setAddingToCart] = useState<number | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)

  useEffect(() => {
    if (windowId) {
      loadDishes()
    }
  }, [windowId])

  const loadDishes = async () => {
    try {
      setLoading(true)
      const res = await windowApi.getDishes(windowId)
      setDishes(res.data)
      // 加载购物车
      try {
        const cartRes = await studentApi.getCart()
        const counts: Record<number, number> = {}
        cartRes.data.forEach(item => {
          counts[item.DishID] = item.Quantity
        })
        setCartCounts(counts)
      } catch (e) {
        console.error('Failed to load cart:', e)
      }
    } catch (err) {
      console.error('Failed to load dishes:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleAddToCart = async (dish: Dish) => {
    if (dish.Stock <= 0 || dish.Status === 'sold_out') return
    
    setAddingToCart(dish.ID)
    try {
      await studentApi.addToCart(dish.ID, 1)
      setCartCounts(prev => ({
        ...prev,
        [dish.ID]: (prev[dish.ID] || 0) + 1
      }))
      setShowSuccess(true)
      setTimeout(() => setShowSuccess(false), 2000)
    } catch (err) {
      console.error('Failed to add to cart:', err)
      alert('添加失败')
    } finally {
      setAddingToCart(null)
    }
  }

  const handleUpdateCart = async (dishId: number, change: number) => {
    const currentCount = cartCounts[dishId] || 0
    const newCount = currentCount + change
    
    if (newCount <= 0) {
      // 从购物车移除
      try {
        // 需要先获取购物车项的 ID
        const cartRes = await studentApi.getCart()
        const cartItem = cartRes.data.find(item => item.DishID === dishId)
        if (cartItem) {
          await studentApi.removeFromCart(cartItem.ID)
          setCartCounts(prev => {
            const newCounts = { ...prev }
            delete newCounts[dishId]
            return newCounts
          })
        }
      } catch (err) {
        console.error('Failed to remove from cart:', err)
      }
    } else {
      // 更新数量
      try {
        const cartRes = await studentApi.getCart()
        const cartItem = cartRes.data.find(item => item.DishID === dishId)
        if (cartItem) {
          await studentApi.updateCartItem(cartItem.ID, newCount)
          setCartCounts(prev => ({
            ...prev,
            [dishId]: newCount
          }))
        }
      } catch (err) {
        console.error('Failed to update cart:', err)
      }
    }
  }

  const totalCartItems = Object.values(cartCounts).reduce((sum, count) => sum + count, 0)

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* 顶部导航 */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-6 h-6 text-gray-600" />
          </button>
          <div className="flex-1">
            <h1 className="text-lg font-bold text-gray-800">
              {windowName || '菜品列表'}
            </h1>
          </div>
        </div>
      </header>

      {/* 成功提示 */}
      {showSuccess && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50">
          <div className="bg-green-500 text-white px-6 py-3 rounded-full shadow-lg flex items-center gap-2">
            <Check className="w-5 h-5" />
            <span>已加入购物车</span>
          </div>
        </div>
      )}

      {/* 菜品列表 */}
      <main className="container mx-auto px-4 py-6">
        {dishes.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <p className="text-lg">暂无菜品</p>
          </div>
        ) : (
          <div className="space-y-4">
            {dishes.map((dish) => (
              <div
                key={dish.ID}
                className="bg-white rounded-xl shadow-sm p-4 flex gap-4 border border-gray-100"
              >
                {/* 菜品图片 */}
                <div className="w-24 h-24 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg flex-shrink-0 flex items-center justify-center">
                  <span className="text-3xl">🍽️</span>
                </div>

                {/* 菜品信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-gray-800 truncate">
                      {dish.Name}
                    </h3>
                    {dish.Status === 'sold_out' && (
                      <span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded-full">
                        售罄
                      </span>
                    )}
                  </div>
                  
                  {dish.Description && (
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                      {dish.Description}
                    </p>
                  )}
                  
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-baseline gap-1">
                      <span className="text-lg font-bold text-red-500">¥{dish.Price}</span>
                      <span className="text-xs text-gray-400">库存: {dish.Stock}</span>
                    </div>

                    {/* 加购按钮 */}
                    {cartCounts[dish.ID] ? (
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleUpdateCart(dish.ID, -1)}
                          className="w-7 h-7 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors"
                        >
                          <Minus className="w-4 h-4 text-gray-600" />
                        </button>
                        <span className="text-base font-semibold w-6 text-center">
                          {cartCounts[dish.ID]}
                        </span>
                        <button
                          onClick={() => handleUpdateCart(dish.ID, 1)}
                          disabled={dish.Stock <= cartCounts[dish.ID] || dish.Status === 'sold_out'}
                          className="w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4 text-white" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleAddToCart(dish)}
                        disabled={dish.Stock <= 0 || dish.Status === 'sold_out' || addingToCart === dish.ID}
                        className="w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4 text-white" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* 底部购物车栏 */}
      {totalCartItems > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/student/cart')}
                className="relative"
              >
                <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center">
                  <ShoppingCart className="w-6 h-6 text-white" />
                </div>
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {totalCartItems}
                </span>
              </button>
              <div className="text-sm text-gray-500">
                已选 <span className="text-gray-800 font-semibold">{totalCartItems}</span> 件
              </div>
            </div>
            <button
              onClick={() => router.push('/student/cart')}
              className="bg-blue-500 text-white px-6 py-2 rounded-full font-semibold hover:bg-blue-600 transition-colors"
            >
              去购物车
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
