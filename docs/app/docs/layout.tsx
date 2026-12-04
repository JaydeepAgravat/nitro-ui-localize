import { DocsLayout } from 'fumadocs-ui/layouts/docs'
import type { ReactNode } from 'react'
import { repoUrl, siteName } from '@/lib/site'
import { source } from '@/source'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <DocsLayout tree={source.pageTree} nav={{ title: siteName, url: '/' }} githubUrl={repoUrl}>
      {children}
    </DocsLayout>
  )
}
