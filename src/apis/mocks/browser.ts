import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { unimplementedApiHandler } from './fallback'
export const worker = setupWorker(...handlers, unimplementedApiHandler)
