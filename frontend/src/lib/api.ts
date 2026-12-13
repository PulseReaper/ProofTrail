import { fetchAuthSession } from 'aws-amplify/auth'
import type { CreateSubmissionResponse, ProofResponse, Submission, SupportMessage, SupportResponse, UploadTarget } from '@/types'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()
const API_URL = (configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:3000' : '')).replace(/\/$/, '')

export const apiIsConfigured = Boolean(API_URL)
export const CAPTCHA_CHALLENGE_URL = apiIsConfigured ? `${API_URL}/auth/captcha/challenge` : ''

export class ApiError extends Error {
  status: number
  code: string

  constructor(message: string, status = 0, code = 'NETWORK_ERROR') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  if (!apiIsConfigured) {
    throw new ApiError('The ProofTrail API is not connected. Deploy with ./deploy.sh to generate the frontend configuration.', 0, 'API_NOT_CONFIGURED')
  }
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body) headers.set('Content-Type', 'application/json')
  if (authenticated) {
    const session = await fetchAuthSession()
    const token = session.tokens?.idToken?.toString()
    if (!token) throw new ApiError('Your session has expired. Please sign in again.', 401, 'UNAUTHENTICATED')
    headers.set('Authorization', `Bearer ${token}`)
  }
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch {
    throw new ApiError('We could not reach ProofTrail. Check your connection and try again.')
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message ?? `The request failed (${response.status}). Please try again.`,
      response.status,
      payload?.error?.code ?? 'API_ERROR',
    )
  }
  return payload as T
}

export const api = {
  createSubmission(input: {
    title: string
    description: string
    testCommand: string
    sourceType: 'repo' | 'zip'
    repoUrl?: string
  }) {
    return request<CreateSubmissionResponse>('/submissions', { method: 'POST', body: JSON.stringify(input) })
  },
  listStudentSubmissions() {
    return request<{ submissions: Submission[] }>('/submissions')
  },
  listMentorSubmissions(status?: string) {
    const query = status ? `?status=${encodeURIComponent(status)}` : ''
    return request<{ submissions: Submission[] }>(`/mentor/submissions${query}`)
  },
  getSubmission(id: string) {
    return request<{ submission: Submission }>(`/submissions/${encodeURIComponent(id)}`)
  },
  startTesting(id: string, zipHash?: string) {
    return request<{ submission: Submission; message?: string }>(`/submissions/${encodeURIComponent(id)}/start`, {
      method: 'POST',
      body: JSON.stringify(zipHash ? { zipHash } : {}),
    })
  },
  review(id: string, decision: 'approve' | 'request_changes', comment: string) {
    return request<{ status: string; proofPath?: string; signingStatus?: string }>(`/submissions/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, comment }),
    })
  },
  getProof(id: string) {
    return request<ProofResponse>(`/public/proof/${encodeURIComponent(id)}`, {}, false)
  },
  supportChat(messages: SupportMessage[]) {
    return request<SupportResponse>('/support/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    })
  },
}

export async function uploadZip(target: UploadTarget, file: File): Promise<void> {
  const form = new FormData()
  Object.entries(target.fields).forEach(([key, value]) => form.append(key, value))
  form.append('file', new Blob([file], { type: 'application/zip' }), file.name)
  let response: Response
  try {
    response = await fetch(target.url, { method: 'POST', body: form })
  } catch {
    throw new ApiError('The ZIP upload failed. Check your connection and try again.')
  }
  if (!response.ok) {
    const detail = await response.text()
    const friendly = response.status === 403 && detail.includes('content-length-range')
      ? 'The ZIP is larger than 20 MB. Reduce it and try again.'
      : 'The ZIP was rejected by private storage. Please upload it again.'
    throw new ApiError(friendly, response.status, 'UPLOAD_FAILED')
  }
}

export async function sha256(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
