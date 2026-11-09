import { Eye, EyeOff } from 'lucide-react'
import { forwardRef, useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'

import { errorProps, Field, IconButton, Input } from '@/components/ui'

interface ApiKeyFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string
  label: string
  error: string | null
}

/** Password-style field for an API key, with a show/hide toggle (keys are pasted, then checked). */
export const ApiKeyField = forwardRef<HTMLInputElement, ApiKeyFieldProps>(function ApiKeyField(
  { id, label, error, ...props },
  ref,
) {
  const { t } = useTranslation('auth')
  const [visible, setVisible] = useState(false)

  return (
    <Field id={id} label={label} error={error}>
      <div className="relative">
        <Input
          ref={ref}
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize="off"
          placeholder={t('setup.apiKeyPlaceholder')}
          invalid={Boolean(error)}
          className="pr-11 font-mono"
          {...errorProps(id, error)}
          {...props}
        />
        <IconButton
          label={t(visible ? 'setup.hide' : 'setup.show')}
          icon={visible ? EyeOff : Eye}
          size="sm"
          onClick={() => setVisible(current => !current)}
          className="absolute top-1/2 right-0.5 -translate-y-1/2"
        />
      </div>
    </Field>
  )
})
