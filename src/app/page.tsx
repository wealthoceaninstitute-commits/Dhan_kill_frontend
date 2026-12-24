'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { TOKEN_KEY } from '@/lib/api'

export default function Home() {
  const router = useRouter()
  useEffect(() => { router.replace(localStorage.getItem(TOKEN_KEY) ? '/dashboard' : '/login') }, [router])
  return null
}
