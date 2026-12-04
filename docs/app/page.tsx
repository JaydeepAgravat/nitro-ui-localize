import Link from 'next/link'
import { Mark } from '@/components/logo'
import { npmUrl, repoUrl, siteDescription, siteName } from '@/lib/site'

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex flex-col gap-4">
        <Mark className="size-14 text-fd-primary" />
        <h1 className="font-display text-5xl tracking-tight">{siteName}</h1>
        <p className="text-lg text-fd-muted-foreground">{siteDescription}</p>
      </div>
      <pre className="rounded-lg border bg-fd-muted px-4 py-3 text-sm">
        <code>bun add nitro-ui-localize</code>
      </pre>
      <div className="flex flex-wrap gap-3 text-sm font-medium">
        <Link href="/docs" className="rounded-lg bg-fd-primary px-4 py-2 text-fd-primary-foreground">
          Read the docs
        </Link>
        <a href={repoUrl} className="rounded-lg border px-4 py-2">
          GitHub
        </a>
        <a href={npmUrl} className="rounded-lg border px-4 py-2">
          npm
        </a>
      </div>
      <ul className="grid gap-3 text-sm text-fd-muted-foreground sm:grid-cols-2">
        <li>Languages in the user&apos;s order, region, currencies, calendar and separators</li>
        <li>Time zone, 24-hour clock, temperature unit, measurement system, first weekday</li>
        <li>A change listener and a re-rendering <code>useLocalize()</code></li>
        <li>Per-app language on Android 13+, same names as react-native-localize</li>
      </ul>
    </main>
  )
}
