import { Archive, RotateCcw } from '../../assets/icons/index';
import { useCallback, useEffect, useRef } from 'react';
import type { ArchiveUndoToastProps } from "../../types/components/projects/ArchiveUndoToast";
import { Button } from '../ui/Button';

const duration = 7000

export function ArchiveUndoToast({
  projectName,
  onUndo,
  onExpire,
}: ArchiveUndoToastProps) {
  const timer = useRef<number | null>(null)
  const startedAt = useRef(0)
  const remaining = useRef(duration)

  const pause = useCallback(() => {
    if (timer.current === null) return
    window.clearTimeout(timer.current)
    timer.current = null
    remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current))
  }, [])

  const resume = useCallback(() => {
    if (timer.current !== null || remaining.current <= 0) return
    startedAt.current = Date.now()
    timer.current = window.setTimeout(() => {
      timer.current = null
      remaining.current = 0
      onExpire()
    }, remaining.current)
  }, [onExpire])

  useEffect(() => {
    resume()
    return pause
  }, [pause, resume])

  return (
    <div
      className="flex min-h-11 items-center gap-3 rounded-menu bg-nav px-3 py-2 text-sm text-primary-ink shadow-raised"
      role="status"
      tabIndex={0}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocusCapture={pause}
      onBlurCapture={(event) => {
        const nextTarget = event.relatedTarget
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          resume()
        }
      }}
    >
      <Archive size={16} className="shrink-0 text-gold" aria-hidden="true" />
      <span className="min-w-0 flex-1">{projectName} archived.</span>
      <Button
        variant="ghost"
        size="sm"
        className="text-gold hover:bg-nav-2 hover:text-primary-ink"
        onClick={onUndo}
      >
        <RotateCcw size={14} aria-hidden="true" />
        Undo
      </Button>
    </div>
  )
}
