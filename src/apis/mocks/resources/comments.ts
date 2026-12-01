import { HttpResponse } from 'msw'
import { z } from 'zod'
import { db } from '../db'
import { body, endpoint, ok, paginate, requireTask } from '../helpers'
export const commentHandlers = [
  endpoint('get', '/api/v1/tasks/{taskId}/comments', ({ params, request }) => {
    const task = requireTask(String(params.taskId))
    return HttpResponse.json(paginate(request, db.comments.filter(comment => comment.taskId === task.id)))
  }),
  endpoint('post', '/api/v1/tasks/{taskId}/comments', async ({ params, request }) => {
    const task = requireTask(String(params.taskId))
    const input = await body(request, z.object({ body: z.string().trim().min(1) }))
    const created = { ...input, id: crypto.randomUUID(), taskId: task.id, authorId: db.members[0].id, createdAt: new Date().toISOString() }
    db.comments.push(created)
    return ok(created)
  }),
]
