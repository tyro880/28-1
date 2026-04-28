import axios from 'axios'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 请求拦截器 - 添加认证 token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/'
    }
    return Promise.reject(error)
  }
)

// 类型定义
export interface User {
  id: number
  username: string
  name: string
  role: 'student' | 'window' | 'admin'
  window_id?: number
}

export interface Window {
  ID: number
  Name: string
  Description: string
  Location: string
  Image: string
}

export interface Dish {
  ID: number
  WindowID: number
  Name: string
  Description: string
  Price: number
  Stock: number
  Status: 'available' | 'sold_out'
  Image: string
}

export interface OrderItem {
  ID: number
  OrderID: number
  DishID: number
  DishName: string
  Price: number
  Quantity: number
  Subtotal: number
}

export interface Order {
  ID: number
  OrderNo: string
  StudentID: number
  WindowID: number
  Status: 'pending' | 'preparing' | 'ready' | 'completed'
  TotalAmount: number
  Remark: string
  CreatedAt: string
  UpdatedAt: string
  Items: OrderItem[]
  Student?: User
  Window?: Window
}

export interface CartItem {
  ID: number
  UserID: number
  DishID: number
  Quantity: number
  Dish: Dish
}

// API 函数
export const authApi = {
  login: (username: string, password: string) =>
    api.post('/login', { username, password }),
}

export const windowApi = {
  getAll: () => api.get<Window[]>('/windows'),
  getDishes: (windowId: number) => api.get<Dish[]>(`/windows/${windowId}/dishes`),
}

export const studentApi = {
  getProfile: () => api.get('/student/profile'),
  getCart: () => api.get<CartItem[]>('/student/cart'),
  addToCart: (dishId: number, quantity: number) =>
    api.post('/student/cart', { dish_id: dishId, quantity }),
  updateCartItem: (cartId: number, quantity: number) =>
    api.put(`/student/cart/${cartId}`, { quantity }),
  removeFromCart: (cartId: number) =>
    api.delete(`/student/cart/${cartId}`),
  checkout: (remark?: string) =>
    api.post('/student/checkout', { remark }),
  getOrders: (page?: number, pageSize?: number) =>
    api.get(`/student/orders`, { params: { page, page_size: pageSize } }),
  getOrder: (orderId: number) =>
    api.get<Order>(`/student/orders/${orderId}`),
}

export const windowAdminApi = {
  getProfile: () => api.get('/window/profile'),
  getOrders: (status?: string) =>
    api.get<Order[]>('/window/orders', { params: { status } }),
  getOrder: (orderId: number) =>
    api.get<Order>(`/window/orders/${orderId}`),
  prepareOrder: (orderId: number) =>
    api.put(`/window/orders/${orderId}/prepare`),
  readyForPickup: (orderId: number) =>
    api.put(`/window/orders/${orderId}/ready`),
  getDishes: () => api.get<Dish[]>('/window/dishes'),
  updateDishStock: (dishId: number, stock: number) =>
    api.put(`/window/dishes/${dishId}/stock`, { stock }),
  updateDishStatus: (dishId: number, status: 'available' | 'sold_out') =>
    api.put(`/window/dishes/${dishId}/status`, { status }),
}

export const adminApi = {
  getStats: () => api.get('/admin/stats'),
  getOrders: (page?: number, pageSize?: number) =>
    api.get('/admin/orders', { params: { page, page_size: pageSize } }),
  getWindows: () => api.get('/admin/windows'),
  createWindow: (data: { name: string; description?: string; location?: string; image?: string }) =>
    api.post('/admin/windows', data),
  updateWindow: (windowId: number, data: { name?: string; description?: string; location?: string; image?: string }) =>
    api.put(`/admin/windows/${windowId}`, data),
  deleteWindow: (windowId: number) =>
    api.delete(`/admin/windows/${windowId}`),
  getUsers: () => api.get('/admin/users'),
  createUser: (data: { username: string; password: string; name?: string; role: string; window_id?: number }) =>
    api.post('/admin/users', data),
  updateUser: (userId: number, data: { password?: string; name?: string; role?: string; window_id?: number }) =>
    api.put(`/admin/users/${userId}`, data),
  deleteUser: (userId: number) =>
    api.delete(`/admin/users/${userId}`),
}

export default api
