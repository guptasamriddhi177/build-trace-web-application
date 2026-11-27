import type { WorkspaceData } from '@/lib/data'

type Jsonify<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Jsonify<U>[]
    : T extends object
      ? { [K in keyof T]: Jsonify<T[K]> }
      : T

export type WorkspaceJSON = Jsonify<WorkspaceData>
export type SourceJSON = WorkspaceJSON['sources'][number]
export type ConnectionJSON = WorkspaceJSON['connections'][number]
export type NoteJSON = WorkspaceJSON['notes'][number]
export type AnalysisJSON = WorkspaceJSON['analyses'][number]

export const LINK_LABELS = ['related to', 'supports', 'contradicts', 'cites', 'published by', 'mentions', 'discovered from'] as const
