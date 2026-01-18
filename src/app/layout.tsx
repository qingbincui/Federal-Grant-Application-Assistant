import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from '@/components/Toaster'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { AnalyticsTracker } from '@/components/AnalyticsTracker'

export const metadata: Metadata = {
  title: 'Federal Grant Application Assistant',
  description: 'Search and manage federal grant opportunities',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
        <Toaster />
        <AnalyticsTracker />
      </body>
    </html>
  )
}
