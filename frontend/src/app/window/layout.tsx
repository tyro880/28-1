'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/authStore'

export default function WindowLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { isAuthenticated, role, initAuth } = useAuthStore()
  const router = useRouter()

  useEffect(() => {
    initAuth()
  }, [initAuth])

  useEffect(() => {
    if (isAuthenticated && role !== 'window') {
      router.push('/')
    }
  }, [isAuthenticated, role, router])

  return <>{children}</>
}
