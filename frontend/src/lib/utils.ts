import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number): string {
  return `¥${amount.toFixed(2)}`
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatOrderStatus(status: string): { text: string; color: string; bgColor: string } {
  const statusMap: Record<string, { text: string; color: string; bgColor: string }> = {
    pending: { text: '待处理', color: 'text-gray-600', bgColor: 'bg-gray-100' },
    preparing: { text: '备餐中', color: 'text-blue-600', bgColor: 'bg-blue-100' },
    ready: { text: '可取餐', color: 'text-green-600', bgColor: 'bg-green-100' },
    completed: { text: '已完成', color: 'text-gray-400', bgColor: 'bg-gray-50' },
  }
  return statusMap[status] || { text: status, color: 'text-gray-600', bgColor: 'bg-gray-100' }
}
