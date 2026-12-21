import { useCallback, useEffect, useState } from 'react'
import { fetchNotes } from '@/services/notes'
import { getErrorMessage } from '@/lib/utils'

/**
 * Load every public note (up to the page limit) for the Browse page.
 * Filtering and sorting happen on the client so search feels instant.
 */
export function useBrowseNotes() {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadNotes = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchNotes()
      // Only approved notes are visible on the public browse page.
      setNotes(data.filter((note) => !note.status || note.status === 'approved'))
    } catch (err) {
      console.error(err)
      setError(getErrorMessage(err, 'We couldn’t load the notes. Please try again.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNotes()
  }, [loadNotes])

  return { notes, loading, error, reload: loadNotes }
}
