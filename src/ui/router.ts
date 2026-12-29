import { useSyncExternalStore } from 'react'
const path = () => location.hash.slice(1) || '/'
export const useRoute = () => useSyncExternalStore(f => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, path)
export const go = (to: string) => { location.hash = to }
