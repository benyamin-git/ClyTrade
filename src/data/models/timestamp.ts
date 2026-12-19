import { z } from 'zod'

export const MAX_TIMESTAMP_MS = 8_640_000_000_000_000

export const timestampSchema = z.number().finite().min(-MAX_TIMESTAMP_MS).max(MAX_TIMESTAMP_MS)
