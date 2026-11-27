import {
  boolean,
  index,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

export const investigation = pgTable(
  'investigation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('userId').notNull(),
    title: text('title').notNull(),
    query: text('query').notNull(),
    inputType: text('inputType').notNull().default('topic'),
    status: text('status').notNull().default('active'),
    description: text('description'),
    pinned: boolean('pinned').notNull().default(false),
    accessCodeHash: text('accessCodeHash'),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  },
  (t) => [index('investigation_user_idx').on(t.userId, t.updatedAt)],
)

export type SourceReference = { title: string; url: string }

export const source = pgTable(
  'source',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    investigationId: uuid('investigationId').notNull(),
    userId: text('userId').notNull(),
    title: text('title').notNull(),
    url: text('url'),
    snippet: text('snippet'),
    category: text('category').notNull().default('website'),
    provider: text('provider').notNull().default('manual'),
    author: text('author'),
    publisher: text('publisher'),
    publishedAt: text('publishedAt'),
    classification: text('classification').notNull().default('unknown'),
    references: jsonb('references').$type<SourceReference[]>().notNull().default([]),
    warnings: jsonb('warnings').$type<string[]>().notNull().default([]),
    saved: boolean('saved').notNull().default(false),
    safetyFlag: text('safetyFlag'),
    x: real('x').notNull().default(0),
    y: real('y').notNull().default(0),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
  },
  (t) => [index('source_inv_idx').on(t.investigationId, t.userId)],
)

export const connection = pgTable(
  'connection',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    investigationId: uuid('investigationId').notNull(),
    userId: text('userId').notNull(),
    sourceId: uuid('sourceId').notNull(),
    targetId: uuid('targetId').notNull(),
    label: text('label'),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
  },
  (t) => [index('connection_inv_idx').on(t.investigationId, t.userId)],
)

export const note = pgTable(
  'note',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    investigationId: uuid('investigationId').notNull(),
    userId: text('userId').notNull(),
    kind: text('kind').notNull().default('note'),
    content: text('content').notNull(),
    sourceId: uuid('sourceId'),
    important: boolean('important').notNull().default(false),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
  },
  (t) => [index('note_inv_idx').on(t.investigationId, t.userId)],
)

export const analysis = pgTable(
  'analysis',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    investigationId: uuid('investigationId').notNull(),
    userId: text('userId').notNull(),
    kind: text('kind').notNull(),
    result: jsonb('result').$type<AnalysisResult>().notNull(),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
  },
  (t) => [index('analysis_inv_idx').on(t.investigationId, t.userId)],
)

export const searchHistory = pgTable(
  'search_history',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('userId').notNull(),
    query: text('query').notNull(),
    investigationId: uuid('investigationId'),
    createdAt: timestamp('createdAt').notNull().defaultNow(),
  },
  (t) => [index('search_history_user_idx').on(t.userId, t.createdAt)],
)

export type AnalysisResult = {
  headline: string
  verified: { statement: string; sourceIds: string[] }[]
  claims: { statement: string; sourceIds: string[]; status: string }[]
  interpretation: string[]
  gaps: string[]
  questions: string[]
  safetyNotice?: string
}

export type Investigation = typeof investigation.$inferSelect
export type Source = typeof source.$inferSelect
export type Connection = typeof connection.$inferSelect
export type Note = typeof note.$inferSelect
export type Analysis = typeof analysis.$inferSelect
export type SearchHistory = typeof searchHistory.$inferSelect
