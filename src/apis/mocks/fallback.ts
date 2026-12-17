import { http, HttpResponse } from 'msw'
import type { components } from "../../types/api/schema"
// Register last so new or misspelled API calls cannot silently reach a backend.
export const unimplementedApiHandler = http.all('*/api/v1/*', () => {
  const payload: components['schemas']['ApiError'] = { error: { code: 'MOCK_NOT_IMPLEMENTED', message: 'No mock handler implements this API operation.' } }
  return HttpResponse.json(payload, { status: 500 })
})
