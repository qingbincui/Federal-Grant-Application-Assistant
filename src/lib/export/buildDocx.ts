/**
 * Build a .docx (full application package) using the docx library.
 * Client-side only: run in browser, use Packer.toBlob.
 */

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  Footer,
  PageBreak,
  HeadingLevel,
  AlignmentType,
  convertInchesToTwip,
  PageNumber,
  BorderStyle,
  WidthType,
} from 'docx'
import type { Project, ApplicationDraft, ExtractedRequirements, EvaluationResult } from '@/types/schemas'
import { NARRATIVE_LABELS, NARRATIVE_KEYS } from '@/lib/build-wizard'

const FONT_SIZE = 24 // 12pt in half-points
const MARGIN = 1

export interface DocxExportOptions {
  evaluation?: EvaluationResult | null
  opportunityTitle?: string
  opportunityAgency?: string
}

function p(text: string, style?: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: FONT_SIZE })],
    style: style ?? 'Normal',
    spacing: { after: 200 },
  })
}

function h1(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 28, bold: true })],
    heading: HeadingLevel.HEADING_1,
    style: 'Heading1',
    spacing: { before: 240, after: 120 },
  })
}

function h2(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 26, bold: true })],
    heading: HeadingLevel.HEADING_2,
    style: 'Heading2',
    spacing: { before: 200, after: 100 },
  })
}

function body(text: string): Paragraph {
  if (!text || !text.trim()) return p('—')
  return new Paragraph({
    children: [new TextRun({ text: text.trim(), size: FONT_SIZE })],
    spacing: { after: 200 },
  })
}

function sectionBlock(title: string, content: string): Paragraph[] {
  return [h2(title), body(content)]
}

/** Build the Document (docx File). */
export function buildDocx(project: Project, options: DocxExportOptions = {}): Document {
  const { evaluation = project.evaluation ?? null, opportunityTitle = '', opportunityAgency = '' } = options
  const draft: ApplicationDraft = project.draft
  const ex: ExtractedRequirements | undefined = project.extractedRequirements
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })

  const oneInch = convertInchesToTwip(MARGIN)
  const halfInch = convertInchesToTwip(0.5)
  const margin = { top: oneInch, right: oneInch, bottom: oneInch, left: oneInch, header: halfInch, footer: halfInch, gutter: 0 }

  const footerParagraph = new Paragraph({
    children: [
      new TextRun('Page '),
      new TextRun({ children: [PageNumber.CURRENT] }),
      new TextRun(' of '),
      new TextRun({ children: [PageNumber.TOTAL_PAGES] }),
    ],
    alignment: AlignmentType.CENTER,
  })

  const children: (Paragraph | Table)[] = []

  // ─── Cover ─────────────────────────────────────────────────────────────────
  children.push(
    new Paragraph({
      children: [new TextRun({ text: project.name, size: 32, bold: true })],
      style: 'Title',
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 200 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Application Package', size: FONT_SIZE })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    p(`Opportunity: ${opportunityTitle || '—'}`, 'Normal'),
    p(`Agency: ${opportunityAgency || '—'}`, 'Normal'),
    p(`Date: ${date}`, 'Normal'),
    new Paragraph({ children: [new PageBreak()] })
  )

  // ─── Table of contents (manual; docx TOC requires Word to update) ───────────
  children.push(h1('Contents'))
  const tocEntries = [
    ...NARRATIVE_KEYS.map((k, i) => `${i + 1}. ${NARRATIVE_LABELS[k]}`),
    `${NARRATIVE_KEYS.length + 1}. Attachments notes`,
    `${NARRATIVE_KEYS.length + 2}. Requirements checklist`,
  ]
  if (evaluation?.rubricScores?.length) tocEntries.push(`${tocEntries.length + 1}. Appendix: Rubric evaluation summary`)
  tocEntries.forEach((t) => children.push(p(t)))
  children.push(new Paragraph({ children: [new PageBreak()] }))

  // ─── Narrative sections ────────────────────────────────────────────────────
  children.push(h1('Narrative'))
  for (const k of NARRATIVE_KEYS) {
    children.push(...sectionBlock(NARRATIVE_LABELS[k], (draft[k] ?? '') as string))
  }
  children.push(...sectionBlock('Attachments notes', draft.attachmentsNotes ?? ''))

  // ─── Requirements checklist table ──────────────────────────────────────────
  children.push(new Paragraph({ children: [new PageBreak()] }))
  children.push(h1('Requirements checklist'))
  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Attachment / Item', bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Required', bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Complete', bold: true })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Notes', bold: true })] })] }),
      ],
    }),
  ]
  const list = ex?.attachmentsChecklist ?? []
  for (const a of list) {
    rows.push(
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(a.name)] }),
          new TableCell({ children: [new Paragraph(a.required ? 'Yes' : 'No')] }),
          new TableCell({ children: [new Paragraph(a.completed ? 'Yes' : 'No')] }),
          new TableCell({ children: [new Paragraph((a.notes ?? '').trim() || '—')] }),
        ],
      })
    )
  }
  if (rows.length === 1) {
    rows.push(
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph('—')] }),
          new TableCell({ children: [new Paragraph('—')] }),
          new TableCell({ children: [new Paragraph('—')] }),
          new TableCell({ children: [new Paragraph('No items extracted.')] }),
        ],
      })
    )
  }
  children.push(
    new Table({
      rows,
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
        left: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
        right: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
      },
    })
  )

  // ─── Rubric evaluation summary (appendix) ───────────────────────────────────
  if (evaluation?.rubricScores?.length) {
    children.push(new Paragraph({ children: [new PageBreak()] }))
    children.push(h1('Appendix: Rubric evaluation summary'))
    const rRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Criterion', bold: true })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Weight', bold: true })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Score (0–5)', bold: true })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Evidence', bold: true })] })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Recommendation', bold: true })] })] }),
        ],
      }),
    ]
    for (const r of evaluation.rubricScores) {
      rRows.push(
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(r.criterion)] }),
            new TableCell({ children: [new Paragraph(String(r.weight) + '%')] }),
            new TableCell({ children: [new Paragraph(String(r.score0to5))] }),
            new TableCell({ children: [new Paragraph(r.evidence)] }),
            new TableCell({ children: [new Paragraph(r.recommendation)] }),
          ],
        })
      )
    }
    children.push(
      new Table({
        rows: rRows,
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
          bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
          left: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
          right: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
          insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
          insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
        },
      })
    )
  }

  return new Document({
    features: { updateFields: true },
    sections: [
      {
        properties: {
          page: {
            margin,
          },
        },
        footers: {
          default: new Footer({
            children: [footerParagraph],
          }),
        },
        children,
      },
    ],
  })
}

/** Client-side: build DOCX and trigger download. */
export async function downloadDocx(project: Project, options: DocxExportOptions = {}): Promise<void> {
  const doc = buildDocx(project, options)
  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${project.name.replace(/[^a-zA-Z0-9]+/g, '_')}_application.docx`
  a.click()
  URL.revokeObjectURL(url)
}
