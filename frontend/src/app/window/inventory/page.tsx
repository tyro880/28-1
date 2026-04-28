'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Dish, windowAdminApi } from '@/lib/api'
import { ArrowLeft, Plus, Minus, Package, Edit3, RefreshCw, Loader2 } from 'lucide-react'

export default function InventoryPage() {
  const router = useRouter()
  const [dishes, setDishes] = useState<Dish[]>([])
  const [loading, setLoading] = useState(true)
  const [editingStock, setEditingStock] = useState<Record<number, string>>({})
  const [saving, setSaving] = useState<number | null>(null)

  useEffect(() => {
    loadDishes()
  }, [])

  const loadDishes = async () => {
    try {
      setLoading(true)
      const res = await windowAdminApi.getDishes()
      setDishes(res.data)
    } catch (err) {
      console.error('Failed to load dishes:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleStockChange = (dishId: number, value: string) => {
    setEditingStock(prev => ({ ...prev, [dishId]: value }))
  }

  const handleSaveStock = async (dish: Dish) => {
    const newStockStr = editingStock[dish.ID]
    if (newStockStr === undefined) return

    const newStock = parseInt(newStockStr)
    if (isNaN(newStock) || newStock < 0) {
      alert('请输入有效的库存数量')
      return
    }

    setSaving(dish.ID)
    try {
      await windowAdminApi.updateDishStock(dish.ID, newStock)
      // 更新本地状态
      setDishes(prev => prev.map(d => 
        d.ID === dish.ID ? { ...d, Stock: newStock } : d
      ))
      setEditingStock(prev => {
        const newState = { ...prev }
        delete newState[dish.ID]
        return newState
      })
    } catch (err: any) {
      alert(err.response?.data?.error || '保存失败')
    } finally {
      setSaving(null)
    }
  }

  const handleQuickAdjust = async (dish: Dish, change: number) => {
    const currentStock = editingStock[dish.ID] !== undefined
      ? parseInt(editingStock[dish.ID]) || 0
      : dish.Stock
    const newStock = Math.max(0, currentStock + change)
    
    setEditingStock(prev => ({ ...prev, [dish.ID]: String(newStock) }))
  }

  const toggleStatus = async (dish: Dish) => {
    const newStatus = dish.Status === 'available' ? 'sold_out' : 'available'
    try {
      await windowAdminApi.updateDishStatus(dish.ID, newStatus as any)
      setDishes(prev => prev.map(d => 
        d.ID === dish.ID ? { ...d, Status: newStatus } : d
      ))
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败')
    }
  }

  const getStatusText = (status: string) => {
    return status === 'available' ? '可售' : '售罄'
  }

  const getStatusColor = (status: string) => {
    return status === 'available' 
      ? { text: 'text-green-600', bg: 'bg-green-100' }
      : { text: 'text-red-600', bg: 'bg-red-100' }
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
          <h1 className="text-lg font-bold text-gray-800">库存管理</h1>
          <button
            onClick={loadDishes}
            className="ml-auto p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <RefreshCw className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </header>

      {/* 库存列表 */}
      <main className="container mx-auto px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
          </div>
        ) : dishes.length === 0 ? (
          <div className="text-center py-20 text-gray-500">
            <Package className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg">暂无菜品</p>
          </div>
        ) : (
          <div className="space-y-4">
            {dishes.map((dish) => {
              const statusColor = getStatusColor(dish.Status)
              const displayStock = editingStock[dish.ID] !== undefined
                ? editingStock[dish.ID]
                : String(dish.Stock)
              const hasChanges = editingStock[dish.ID] !== undefined

              return (
                <div
                  key={dish.ID}
                  className={`bg-white rounded-xl shadow-sm p-5 border ${
                    dish.Status === 'sold_out' ? 'border-red-100 opacity-75' : 'border-gray-100'
                  }`}
                >
                  <div className="flex gap-4">
                    {/* 菜品图片 */}
                    <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg flex-shrink-0 flex items-center justify-center">
                      <span className="text-3xl">🍽️</span>
                    </div>

                    {/* 菜品信息 */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-semibold text-gray-800 flex items-center gap-2">
                            {dish.Name}
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor.bg} ${statusColor.text}`}>
                              {getStatusText(dish.Status)}
                            </span>
                          </h3>
                          {dish.Description && (
                            <p className="text-sm text-gray-500 mt-1 line-clamp-1">
                              {dish.Description}
                            </p>
                          )}
                          <p className="text-sm text-red-500 font-semibold mt-1">
                            ¥{dish.Price}
                          </p>
                        </div>
                      </div>

                      {/* 库存控制 */}
                      <div className="mt-4 flex items-center gap-4">
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-gray-500">库存:</span>
                          
                          {/* 减号 */}
                          <button
                            onClick={() => handleQuickAdjust(dish, -1)}
                            className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center hover:bg-gray-200 transition-colors"
                          >
                            <Minus className="w-4 h-4 text-gray-600" />
                          </button>

                          {/* 数量输入 */}
                          <input
                            type="number"
                            value={displayStock}
                            onChange={(e) => handleStockChange(dish.ID, e.target.value)}
                            className="w-16 text-center px-2 py-1.5 border border-gray-200 rounded-lg text-gray-800 font-semibold focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                            min="0"
                          />

                          {/* 加号 */}
                          <button
                            onClick={() => handleQuickAdjust(dish, 1)}
                            className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center hover:bg-gray-200 transition-colors"
                          >
                            <Plus className="w-4 h-4 text-gray-600" />
                          </button>
                        </div>

                        {/* 操作按钮 */}
                        <div className="flex items-center gap-2 ml-auto">
                          {/* 保存库存 */}
                          {hasChanges && (
                            <button
                              onClick={() => handleSaveStock(dish)}
                              disabled={saving === dish.ID}
                              className="px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors disabled:opacity-50 flex items-center gap-1"
                            >
                              {saving === dish.ID ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Edit3 className="w-4 h-4" />
                              )}
                              保存
                            </button>
                          )}

                          {/* 上下架 */}
                          <button
                            onClick={() => toggleStatus(dish)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                              dish.Status === 'available'
                                ? 'bg-red-50 text-red-600 hover:bg-red-100'
                                : 'bg-green-50 text-green-600 hover:bg-green-100'
                            }`}
                          >
                            {dish.Status === 'available' ? '下架' : '上架'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
