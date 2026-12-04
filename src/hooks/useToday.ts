import { startOfDay } from 'date-fns'
import { useEffect, useState } from 'react'

/** The current day, refreshed when the date changes while the app is open. */
export function useToday() {
  const [today, setToday] = useState(() => startOfDay(new Date()))
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = startOfDay(new Date())
      setToday((current) =>
        current.getTime() === now.getTime() ? current : now,
      )
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return today
}
