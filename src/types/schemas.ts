import { z } from 'zod'

// ─── FundingSource ───────────────────────────────────────────────────────────
export const FundingSourceSchema = z.enum(['grants_gov', 'sam_gov', 'federal_register'])
export type FundingSource = z.infer<typeof FundingSourceSchema>

// ─── OpportunitySummary ──────────────────────────────────────────────────────
export const OpportunitySummarySchema = z.object({
  id: z.string(),
  source: FundingSourceSchema,
  title: z.string(),
  agency: z.string(),
  postedDate: z.string(),
  closeDate: z.string().optional(),
  url: z.string().url(),
  summary: z.string().optional(),
  tags: z.array(z.string()).optional(),
})
export type OpportunitySummary = z.infer<typeof OpportunitySummarySchema>

// ─── OpportunityDetail (extends summary) ─────────────────────────────────────
export const AttachmentChecklistItemSchema = z.object({
  name: z.string(),
  required: z.boolean(),
  notes: z.string().optional(),
})

export const EvaluationCriterionSchema = z.object({
  name: z.string(),
  weight: z.number(),
  description: z.string().optional(),
})

export const EligibilitySchema = z.object({
  applicantTypes: z.array(z.string()),
  geography: z.array(z.string()).optional(),
  notes: z.string().optional(),
})

export const OpportunityDetailSchema = OpportunitySummarySchema.extend({
  fullText: z.string().optional(),
  attachmentsChecklist: z.array(AttachmentChecklistItemSchema),
  evaluationCriteria: z.array(EvaluationCriterionSchema),
  eligibility: EligibilitySchema,
})
export type OpportunityDetail = z.infer<typeof OpportunityDetailSchema>

// ─── ApplicationDraft (structured sections) ──────────────────────────────────
export const ApplicationDraftSchema = z.object({
  abstract: z.string().default(''),
  needStatement: z.string().default(''),
  projectDesign: z.string().default(''),
  workPlan: z.string().default(''),
  evaluationPlan: z.string().default(''),
  budgetNarrative: z.string().default(''),
  orgCapacity: z.string().default(''),
  equityJustice: z.string().default(''),
  sustainability: z.string().default(''),
  attachmentsNotes: z.string().default(''),
})
export type ApplicationDraft = z.infer<typeof ApplicationDraftSchema>

// ─── EvaluationResult ────────────────────────────────────────────────────────
export const SeveritySchema = z.enum(['low', 'med', 'high'])
export type Severity = z.infer<typeof SeveritySchema>

export const GapAnalysisItemSchema = z.object({
  gap: z.string(),
  severity: SeveritySchema,
  recommendation: z.string(),
})
export type GapAnalysisItem = z.infer<typeof GapAnalysisItemSchema>

export const RubricScoreItemSchema = z.object({
  criterion: z.string(),
  weight: z.number(),
  score0to5: z.number(),
  evidence: z.string(),
  recommendation: z.string(),
})
export type RubricScoreItem = z.infer<typeof RubricScoreItemSchema>

export const ComplianceCheckItemSchema = z.object({
  check: z.string(),
  pass: z.boolean(),
  details: z.string(),
})
export type ComplianceCheckItem = z.infer<typeof ComplianceCheckItemSchema>

export const EvaluationResultSchema = z.object({
  matchScore: z.number().min(0).max(100),
  reasons: z.array(z.string()),
  gapAnalysis: z.array(GapAnalysisItemSchema),
  rubricScores: z.array(RubricScoreItemSchema),
  complianceChecks: z.array(ComplianceCheckItemSchema),
})
export type EvaluationResult = z.infer<typeof EvaluationResultSchema>

// ─── ProjectProfile ──────────────────────────────────────────────────────────
export const ProjectProfileSchema = z.object({
  mission: z.string().default(''),
  goals: z.string().default(''),
  geography: z.string().default(''),
  targetPopulation: z.string().default(''),
  partners: z.string().default(''),
  budgetRange: z.string().default(''),
})
export type ProjectProfile = z.infer<typeof ProjectProfileSchema>

// ─── SelectedOpportunity (ref only) ──────────────────────────────────────────
export const SelectedOpportunitySchema = z.object({
  source: FundingSourceSchema,
  id: z.string(),
})
export type SelectedOpportunity = z.infer<typeof SelectedOpportunitySchema>

// ─── ExtractedRequirements (from NOFO parser; editable in UI) ─────────────────
export const ExtractedAttachmentSchema = z.object({
  name: z.string(),
  required: z.boolean(),
  notes: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  verifyNote: z.string().optional(),
  completed: z.boolean().optional(),
})
export type ExtractedAttachment = z.infer<typeof ExtractedAttachmentSchema>

export const ExtractedCriterionSchema = z.object({
  name: z.string(),
  weight: z.number(),
  description: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  verifyNote: z.string().optional(),
  completed: z.boolean().optional(),
})
export type ExtractedCriterion = z.infer<typeof ExtractedCriterionSchema>

export const ExtractedComplianceSchema = z.object({
  check: z.string(),
  details: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  verifyNote: z.string().optional(),
  completed: z.boolean().optional(),
})
export type ExtractedCompliance = z.infer<typeof ExtractedComplianceSchema>

export const ExtractedRequirementsSchema = z.object({
  attachmentsChecklist: z.array(ExtractedAttachmentSchema),
  evaluationCriteria: z.array(ExtractedCriterionSchema),
  complianceChecks: z.array(ExtractedComplianceSchema),
})
export type ExtractedRequirements = z.infer<typeof ExtractedRequirementsSchema>

// ─── Project ─────────────────────────────────────────────────────────────────
export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  projectProfile: ProjectProfileSchema,
  selectedOpportunity: SelectedOpportunitySchema.optional(),
  nofoTextInput: z.string().optional(),
  draft: ApplicationDraftSchema,
  evaluation: EvaluationResultSchema.optional(),
  extractedRequirements: ExtractedRequirementsSchema.optional(),
})
export type Project = z.infer<typeof ProjectSchema>

// ─── Helpers ─────────────────────────────────────────────────────────────────
export const emptyApplicationDraft = (): ApplicationDraft =>
  ApplicationDraftSchema.parse({})

export const emptyProjectProfile = (): ProjectProfile =>
  ProjectProfileSchema.parse({})
