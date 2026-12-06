export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
}

/**
 * Helper terpusat untuk memanggil Vercel Serverless Functions (/api/*)
 * atau endpoint eksternal dengan error handling konsisten.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, headers, ...rest } = options
  const response = await fetch(path, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText)
    throw new Error(`API Error ${response.status}: ${errorText || response.statusText}`)
  }

  return (await response.json()) as T
}
