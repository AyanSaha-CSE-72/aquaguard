export type SourceType = 'piped' | 'tube_well' | 'dug_well' | 'surface' | 'unknown'
export type BinaryEvidence = 'yes' | 'no' | 'unknown'
export type EColiResult = 'positive' | 'negative' | 'not_tested'
export type RiskCategory = 'low' | 'moderate' | 'elevated' | 'high'

export interface AssessmentInput {
  source_type: SourceType
  ph: number | null
  turbidity_ntu: number | null
  conductivity_us_cm: number | null
  tds_mg_l: number | null
  ecoli_result: EColiResult
  recent_rainfall: BinaryEvidence
  sanitation_risk: BinaryEvidence
  notes: string
}

export interface AssessmentResult {
  id: string
  created_at: string
  source_type: SourceType
  risk_probability: number
  risk_category: RiskCategory
  evidence_count: number
  missing_evidence: string[]
  evidence_summary: { label: string; value: string }[]
  explanations: string[]
  recommendations: string[]
  uncertainty: string
  exact_probability: number
  approximate_probability: number
  approximate_samples: number
  limitations: string[]
  inputs: AssessmentInput
}

export interface DashboardSummary {
  total_assessments: number
  average_risk: number | null
  risk_distribution: Record<RiskCategory, number>
  missing_evidence_rate: number | null
  recent_assessments: AssessmentResult[]
}

export interface NetworkNode {
  id: string
  label: string
  group: string
  description: string
}

export interface NetworkResponse {
  nodes: NetworkNode[]
  edges: { source: string; target: string }[]
  model_note: string
}
