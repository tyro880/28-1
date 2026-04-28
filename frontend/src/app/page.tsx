'use client'

import { useRouter } from 'next/navigation'
import { Utensils, Store, Settings } from 'lucide-react'

export default function HomePage() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-800 mb-4">
            线上点餐管理系统
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            学生提前手机下单，窗口按单备餐，到了直接取。高效便捷，减少等待。
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {/* 学生端 */}
          <button
            onClick={() => router.push('/student')}
            className="group relative bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-8 text-center border border-gray-100 hover:border-blue-200"
          >
            <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
              <Utensils className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-3">学生端</h2>
            <p className="text-gray-600 leading-relaxed">
              浏览各窗口菜品，加购物车一次结算，查看订单状态，翻页查历史订单
            </p>
            <div className="mt-6 text-blue-600 font-semibold flex items-center justify-center gap-2">
              进入系统
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </button>

          {/* 窗口端 */}
          <button
            onClick={() => router.push('/window')}
            className="group relative bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-8 text-center border border-gray-100 hover:border-green-200"
          >
            <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
              <Store className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-3">窗口端</h2>
            <p className="text-gray-600 leading-relaxed">
              独立登录，查看本窗口待处理订单，标记备餐完成，调整库存数量
            </p>
            <div className="mt-6 text-green-600 font-semibold flex items-center justify-center gap-2">
              进入系统
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </button>

          {/* 管理后台 */}
          <button
            onClick={() => router.push('/admin')}
            className="group relative bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-8 text-center border border-gray-100 hover:border-purple-200"
          >
            <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
              <Settings className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-3">管理后台</h2>
            <p className="text-gray-600 leading-relaxed">
              汇总全校今日订单量、营业额、各窗口销量排行，添加新窗口、分配账号
            </p>
            <div className="mt-6 text-purple-600 font-semibold flex items-center justify-center gap-2">
              进入系统
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </div>
          </button>
        </div>

        <div className="text-center mt-16 text-gray-500 text-sm">
          <p>默认管理员账号：admin / admin123</p>
        </div>
      </div>
    </div>
  )
}
