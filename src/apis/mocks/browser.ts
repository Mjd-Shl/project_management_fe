import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { unimplementedApiHandler } from './fallback'
import { pendingAuthHandlers } from './resources/auth'
export const worker = setupWorker(...pendingAuthHandlers, ...handlers, unimplementedApiHandler)
