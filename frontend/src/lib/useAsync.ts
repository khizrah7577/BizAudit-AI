import { useCallback, useEffect, useState } from 'react'

export function useAsync<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(() => {
    setError(null)
    load().then(setData, (e: Error) => setError(e.message))
  }, [load])
  useEffect(run, [run])
  return { data, error, retry: run }
}
