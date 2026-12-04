import { RootProvider } from 'fumadocs-ui/provider/next'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { basePath, siteDescription, siteName, siteUrl } from '@/lib/site'
import './global.css'

export const metadata: Metadata = {
  metadataBase: new URL(`${siteUrl}/`),
  title: { default: siteName, template: `%s | ${siteName}` },
  description: siteDescription,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        {/* GitHub Pages has no server, so search runs on an index exported at build time. */}
        <RootProvider search={{ options: { type: 'static', api: `${basePath}/api/search` } }}>{children}</RootProvider>
      </body>
    </html>
  )
}
