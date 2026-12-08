"use client"

import { useEffect, useRef } from 'react'

export const LEAVE_MESSAGE = 'You have unsaved changes on this page. Leave without saving?'

// Every mounted form with unsaved changes. Lets in-page navigation that is not a link (e.g. switching a Settings tab)
// ask the same question through confirmDiscardUnsaved().
const dirtyForms = new Set()

/** True when nothing is unsaved, or the user agrees to lose it. */
export function confirmDiscardUnsaved() {
  if (![...dirtyForms].some((ref) => ref.current)) return true
  return typeof window === 'undefined' ? true : window.confirm(LEAVE_MESSAGE)
}

/**
 * Warns before leaving while `dirty`: closing / reloading the tab (beforeunload) and following an in-app link (a capture-phase
 * click listener, since the app router has no "before navigate" hook). Links to an anchor on the same page and new-tab links
 * are not navigation away, so they are let through.
 */
export function useUnsavedChangesWarning(dirty) {
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty
  useEffect(() => {
    dirtyForms.add(dirtyRef)
    const onBeforeUnload = (e) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = '' } }
    const onClick = (e) => {
      if (!dirtyRef.current) return
      const a = e.target.closest?.('a[href]')
      const href = a?.getAttribute('href')
      if (!href || href.startsWith('#') || a.target === '_blank') return
      if (!window.confirm(LEAVE_MESSAGE)) { e.preventDefault(); e.stopPropagation() }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      dirtyForms.delete(dirtyRef)
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [])
}

export default useUnsavedChangesWarning
