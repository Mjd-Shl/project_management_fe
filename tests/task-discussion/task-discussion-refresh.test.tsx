// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useTaskDiscussion } from '../../src/hooks/task-discussion/useTaskDiscussion'

const api = vi.hoisted(() => ({ load: vi.fn(), user: vi.fn() }))
vi.mock('../../src/apis/task-discussion/taskDiscussionApi', () => ({
  loadTaskDiscussion: api.load,
  discussionUser: api.user,
  createComment: vi.fn(), editComment: vi.fn(), deleteComment: vi.fn(), uploadTaskAttachment: vi.fn(),
}))
beforeEach(() => {
  vi.useFakeTimers()
  api.load.mockReset().mockResolvedValue({ comments: [], attachments: [], activity: [] })
  api.user.mockReset().mockResolvedValue({ id: 'ali' })
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })
it('loads the current user once while continuing visible polling', async () => {
  renderHook(() => useTaskDiscussion('task-1'))
  await act(async () => {})
  await act(async () => { await vi.advanceTimersByTimeAsync(60000) })
  expect(api.load).toHaveBeenCalledTimes(3)
  expect(api.user).toHaveBeenCalledTimes(1)
})
it('pauses refresh in a hidden tab and refreshes when it becomes visible', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get')
  renderHook(() => useTaskDiscussion('task-1'))
  await act(async () => {})
  visibility.mockReturnValue('hidden')
  await act(async () => { await vi.advanceTimersByTimeAsync(60000); window.dispatchEvent(new Event('focus')) })
  expect(api.load).toHaveBeenCalledTimes(1)
  visibility.mockReturnValue('visible')
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(api.load).toHaveBeenCalledTimes(2)
  expect(api.user).toHaveBeenCalledTimes(1)
})
