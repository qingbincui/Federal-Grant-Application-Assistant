'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { trackPage } from '@/lib/analytics'

export function AnalyticsTracker() {
  const path = usePathname()
  useEffect(() => {
    if (path) trackPage(path)
  }, [path])
  return null
}
