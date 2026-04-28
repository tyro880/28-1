import { create } from 'zustand'
import { User } from '@/lib/api'

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  role: 'student' | 'window' | 'admin' | null
  
  setUser: (user: User, token: string) => void
  logout: () => void
  initAuth: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  role: null,

  setUser: (user: User, token: string) => {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(user))
    set({
      user,
      token,
      isAuthenticated: true,
      role: user.role,
    })
  },

  logout: () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      role: null,
    })
  },

  initAuth: () => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token')
      const userStr = localStorage.getItem('user')
      
      if (token && userStr) {
        try {
          const user = JSON.parse(userStr) as User
          set({
            user,
            token,
            isAuthenticated: true,
            role: user.role,
          })
        } catch (e) {
          console.error('Failed to parse user from localStorage:', e)
          localStorage.removeItem('token')
          localStorage.removeItem('user')
        }
      }
    }
  },
}))
