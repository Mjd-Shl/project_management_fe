import { setupWorker } from 'msw/browser'
import { unimplementedApiHandler } from './fallback'
import { handlers } from './handlers'
export const worker = setupWorker(...handlers, unimplementedApiHandler)
