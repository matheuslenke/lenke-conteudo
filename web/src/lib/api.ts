import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { NewsItem, NewsStatus, Overview, Pillar, Post, PostEvent, PostMedia, Source, Status } from "./types"

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", "x-app": "1" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
  })
  if (response.status === 401) {
    location.href = `/login?next=${encodeURIComponent(location.pathname + location.hash)}`
    throw new ApiError(401, "Sua sessão expirou. Entre de novo.")
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(response.status, data.error ?? (navigator.onLine ? `Algo deu errado (${response.status}).` : "Você está offline."))
  return data as T
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, refetchOnWindowFocus: true, retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2 },
  },
})

export type PostInput = Partial<Omit<Post, "id" | "pillar_name" | "pillar_color" | "created_at" | "updated_at" | "created_by" | "hashtags" | "media">> & { hashtags?: string[] | string; media_urls?: string[] }

// ---------- leituras ----------
export const usePillars = () => useQuery({ queryKey: ["pillars"], queryFn: () => api<Pillar[]>("pillars") })
export const usePosts = (archived = false) => useQuery({ queryKey: ["posts", archived], queryFn: () => api<Post[]>(`posts${archived ? "?arquivados=1" : ""}`) })
export const usePost = (id: string | null) => useQuery({ queryKey: ["post", id], queryFn: () => api<Post>(`posts/${id}`), enabled: Boolean(id) })
/** Post aberto no teleprompter: confere a cada 5 s se o roteiro mudou em outro aparelho ou pelo assistente. */
export const useLivePost = (id: string | null) => useQuery({ queryKey: ["post", id], queryFn: () => api<Post>(`posts/${id}`), enabled: Boolean(id), staleTime: 0, refetchInterval: 5_000 })
export const usePostHistory = (id: string | null) => useQuery({ queryKey: ["post", id, "history"], queryFn: () => api<PostEvent[]>(`posts/${id}/history`), enabled: Boolean(id) })
export const useOverview = () => useQuery({ queryKey: ["overview"], queryFn: () => api<Overview>("overview") })
export const useProfile = () => useQuery({ queryKey: ["profile"], queryFn: () => api<{ content: string; updated_at: string }>("profile") })
export const useNews = (status: NewsStatus | "") => useQuery({ queryKey: ["news", status], queryFn: () => api<NewsItem[]>(`news${status ? `?status=${status}` : ""}`) })
export const useSources = () => useQuery({ queryKey: ["sources"], queryFn: () => api<Source[]>("sources") })

// ---------- escritas ----------
function useInvalidate() {
  const client = useQueryClient()
  return (...keys: string[]) => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] })))
}

export function useSavePost() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: PostInput & { id?: string }) => id ? api<Post>(`posts/${id}`, { method: "PATCH", body }) : api<Post>("posts", { method: "POST", body }),
    onSuccess: () => invalidate("posts", "post", "overview", "pillars"),
  })
}

export function useDeletePost() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (id: string) => api(`posts/${id}`, { method: "DELETE" }), onSuccess: () => invalidate("posts", "overview", "pillars") })
}

export function useUploadPostMedia() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ postId, file }: { postId: string; file: File }) => {
      const response = await fetch(`/api/posts/${postId}/media`, {
        method: "POST",
        headers: {
          "content-type": file.type || "image/png",
          "x-app": "1",
          "x-filename": encodeURIComponent(file.name || "print.png"),
        },
        body: file,
        credentials: "same-origin",
      })
      if (response.status === 401) {
        location.href = `/login?next=${encodeURIComponent(location.pathname + location.hash)}`
        throw new ApiError(401, "Sua sessão expirou. Entre de novo.")
      }
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new ApiError(response.status, data.error ?? `Erro ao enviar imagem (${response.status}).`)
      return data as PostMedia
    },
    onSuccess: () => invalidate("posts", "post"),
  })
}

export function useDeletePostMedia() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ postId, mediaId }: { postId: string; mediaId: string }) => api(`posts/${postId}/media/${mediaId}`, { method: "DELETE" }),
    onSuccess: () => invalidate("posts", "post"),
  })
}

export function useReorderPostMedia() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ postId, ids }: { postId: string; ids: string[] }) => api<Post>(`posts/${postId}/media/reorder`, { method: "POST", body: { ids } }),
    onSuccess: () => invalidate("posts", "post"),
  })
}

/** Reordena com atualização otimista: o cartão fica onde foi solto enquanto a API responde. */
export function useReorder() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ status, ids }: { status: Status; ids: string[] }) => api("reorder", { method: "POST", body: { status, ids } }),
    onMutate: async ({ status, ids }) => {
      await client.cancelQueries({ queryKey: ["posts"] })
      const snapshots = client.getQueriesData<Post[]>({ queryKey: ["posts"] })
      for (const [key, posts] of snapshots) {
        if (!posts) continue
        client.setQueryData<Post[]>(key, posts.map((post) => {
          const index = ids.indexOf(post.id)
          return index === -1 ? post : { ...post, status, position: index + 1 }
        }))
      }
      return { snapshots }
    },
    onError: (_error, _vars, context) => context?.snapshots.forEach(([key, data]) => client.setQueryData(key, data)),
    onSettled: () => client.invalidateQueries({ queryKey: ["posts"] }).then(() => client.invalidateQueries({ queryKey: ["overview"] })),
  })
}

export function useNewsAction() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: NewsStatus }) => api<NewsItem>(`news/${id}`, { method: "PATCH", body: { status } }),
    onSuccess: () => invalidate("news", "overview"),
  })
}

export function useNewsToIdea() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (id: string) => api<Post>(`news/${id}/idea`, { method: "POST" }), onSuccess: () => invalidate("news", "posts", "overview") })
}

export function useRefreshNews() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: () => api<{ fonte: string; novos?: number; erro?: string }[]>("news/refresh", { method: "POST" }),
    onSuccess: () => invalidate("news", "sources", "overview"),
  })
}

export function useSaveProfile() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (content: string) => api("profile", { method: "PUT", body: { content } }), onSuccess: () => invalidate("profile") })
}

export function useSavePillar() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<Pillar>) => id ? api<Pillar>(`pillars/${id}`, { method: "PATCH", body }) : api<Pillar>("pillars", { method: "POST", body }),
    onSuccess: () => invalidate("pillars", "posts"),
  })
}

export function useDeletePillar() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: (id: string) => api(`pillars/${id}`, { method: "DELETE" }), onSuccess: () => invalidate("pillars", "posts") })
}

export function useSourceActions() {
  const invalidate = useInvalidate()
  const done = () => invalidate("sources", "news")
  return {
    add: useMutation({ mutationFn: (body: { name: string; url: string; kind?: "rss" | "x" }) => api<Source>("sources", { method: "POST", body }), onSuccess: done }),
    toggle: useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => api(`sources/${id}`, { method: "PATCH", body: { active } }), onSuccess: done }),
    remove: useMutation({ mutationFn: (id: string) => api(`sources/${id}`, { method: "DELETE" }), onSuccess: done }),
  }
}
