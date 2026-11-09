import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { checkApiKey } from '@/api'

import { apiKeyCheckFailure, type ApiKeyCheckFailure } from '../lib/apiKeyCheck'

const apiKeySchema = z.object({ apiKey: z.string().trim().min(1) })

type ApiKeyFormValues = z.infer<typeof apiKeySchema>

/**
 * A key form that asks the server before keeping anything: `onAccepted` only runs with a
 * key the backend took, so a wrong one never replaces the stored key.
 */
export function useApiKeyForm(onAccepted: (apiKey: string) => void) {
  const [failure, setFailure] = useState<ApiKeyCheckFailure | null>(null)
  const form = useForm<ApiKeyFormValues>({
    resolver: zodResolver(apiKeySchema),
    defaultValues: { apiKey: '' },
  })

  const submit = form.handleSubmit(async ({ apiKey }) => {
    setFailure(null)
    try {
      await checkApiKey(apiKey)
    } catch (error) {
      setFailure(apiKeyCheckFailure(error))
      return
    }
    onAccepted(apiKey)
  })

  return {
    register: form.register,
    submit,
    isSubmitting: form.formState.isSubmitting,
    isDirty: form.formState.isDirty,
    required: Boolean(form.formState.errors.apiKey),
    failure,
  }
}
