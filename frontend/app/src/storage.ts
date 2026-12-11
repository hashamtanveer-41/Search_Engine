export function readStore<T>(key: string, fallback: T, session = false): T {
  try {
    const item = (session ? sessionStorage : localStorage).getItem(key)
    return item === null ? fallback : JSON.parse(item)
  } catch { return fallback }
}

export function writeStore<T>(key: string, value: T, session = false) {
  try { (session ? sessionStorage : localStorage).setItem(key, JSON.stringify(value)) } catch { /* Storage can be unavailable. */ }
}
