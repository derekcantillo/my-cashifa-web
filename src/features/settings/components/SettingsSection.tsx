import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button, Card } from '@/components/ui'

interface SettingsSectionProps {
  id: string
  title: string
  description?: ReactNode
  /** Action shown next to the title (e.g. "+ Agregar"). */
  action?: ReactNode
  children: ReactNode
}

/** One block of Ajustes: heading and description on the page, the content in a raised card. */
export function SettingsSection({
  id,
  title,
  description,
  action,
  children,
}: SettingsSectionProps) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 space-y-1">
          <h2 id={id} className="scroll-mt-24 text-title text-ink">
            {title}
          </h2>
          {description && (
            <p className="max-w-xl text-body-sm text-ink-muted text-pretty">{description}</p>
          )}
        </div>
        {action}
      </div>
      <Card padding="none" className="px-6 py-2">
        {children}
      </Card>
    </section>
  )
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" icon={Plus} onClick={onClick} className="sm:-mr-3.5">
      {label}
    </Button>
  )
}
