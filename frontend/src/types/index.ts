export type SubmissionStatus =
  | 'SUBMITTED'
  | 'TESTING'
  | 'AWAITING_MENTOR'
  | 'TESTS_FAILED'
  | 'APPROVED'
  | 'CHANGES_REQUESTED'

export type TestStatus = 'NOT_RUN' | 'RUNNING' | 'PASSED' | 'FAILED'

export interface Submission {
  submissionId: string
  studentId: string
  studentName: string
  title: string
  description: string
  sourceType: 'repo' | 'zip'
  repoUrl?: string
  testCommand: string
  status: SubmissionStatus
  testStatus: TestStatus
  testsPassed: number
  testsFailed: number
  testsTotal: number
  testDurationSeconds?: number
  testLogExcerpt?: string
  testLogUrl?: string
  commitHash?: string
  zipHash?: string
  createdAt: string
  updatedAt: string
  testingStartedAt?: string
  aiSummary?: string
  aiSummaryStatus?: 'GENERATED' | 'FALLBACK'
  aiSummaryError?: string
  mentorName?: string
  mentorComment?: string
  reviewedAt?: string
  approvedAt?: string
  signingStatus?: 'SIGNED' | 'DISABLED' | 'UNAVAILABLE'
}

export interface UploadTarget {
  url: string
  fields: Record<string, string>
}

export interface CreateSubmissionResponse {
  submission: Submission
  upload?: UploadTarget
  maxZipBytes: number
}

export interface TestResults {
  status: TestStatus
  passed: number
  failed: number
  total: number
  durationSeconds: number
}

export interface ProofPayload {
  proofVersion: number
  submissionId: string
  studentName: string
  title: string
  description: string
  repo: string
  sourceHash: string
  testResults: TestResults
  aiSummary: string
  aiSummaryStatus: 'GENERATED' | 'FALLBACK'
  mentorId: string
  mentorName: string
  mentorComment: string
  approvedAt: string
}

export interface Verification {
  status: 'VERIFIED' | 'TAMPERED' | 'UNAVAILABLE'
  verified: boolean | null
  checkedAt: string
  message: string
  payloadHash?: string
  signatureAlgorithm?: string
}

export interface ProofResponse {
  proof: ProofPayload
  verification: Verification
}

export interface SupportMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface SupportResponse {
  answer: string
  status: 'GENERATED' | 'FALLBACK'
  model?: string
  message?: string
}
