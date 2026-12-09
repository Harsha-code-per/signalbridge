import * as z from 'zod/mini';
import { findPlace } from './districts.js';

export const MAX_MESSAGE_LENGTH = 1800;
const MAX_CLAIMS = 6;

/** Weather categories supported by the deterministic CAP comparison. */
const hazards = [
  'Avalanche',
  'Heavy snow',
  'Heavy rain',
  'Flood',
  'Thunderstorm',
  'Lightning',
  'Dense fog',
  'Heatwave',
  'Cold wave',
  'Cyclone',
  'Strong wind',
] as const;

const claimKinds = ['advisory', 'closure', 'incident', 'other'] as const;

export const checkRequestSchema = z.strictObject({
  message: z.string().check(z.trim(), z.minLength(8), z.maxLength(MAX_MESSAGE_LENGTH)),
  district: z.string().check(
    z.maxLength(60),
    z.refine((name) => Boolean(findPlace(name))),
  ),
});

export type CheckRequest = z.infer<typeof checkRequestSchema>;

const claimSchema = z.strictObject({
  quote: z.string().check(z.minLength(3), z.maxLength(380)),
  kind: z.enum(claimKinds),
  hazard: z.nullable(z.enum(hazards)),
  location: z.nullable(z.string().check(z.minLength(1), z.maxLength(100))),
  date: z.nullable(z.iso.date()),
  hasUnresolvedContext: z.boolean(),
});

export const extractionSchema = z.strictObject({
  claims: z.array(claimSchema).check(z.maxLength(MAX_CLAIMS)),
});

export type Claim = z.infer<typeof claimSchema>;
export type Hazard = (typeof hazards)[number];

/** Matched fields always come from the official CAP record. */
export interface Evidence {
  id: string;
  event: string;
  headline: string;
  area: string;
  sender: string;
  url: string;
  issuedAt: string;
  startsAt: string;
  expiresAt: string;
  severity: string;
  instruction: string | null;
}

export type UnconfirmedReason =
  | 'outside-scope'
  | 'unclear-context'
  | 'location-mismatch'
  | 'no-current-match'
  | 'expired'
  | 'feed-unavailable';

export type CheckedClaim =
  | { quote: string; status: 'supported'; hazard: Hazard; date: string; evidence: Evidence }
  | { quote: string; status: 'unconfirmed'; reason: UnconfirmedReason };

export interface CheckResult {
  mode: 'live' | 'replay';
  checkedAt: string;
  district: string;
  region: string;
  model: string | null;
  sourceStatus: 'reachable' | 'partial' | 'unavailable' | 'archive';
  claims: CheckedClaim[];
}

const evidenceSchema: z.ZodMiniType<Evidence> = z.object({
  id: z.string(),
  event: z.string(),
  headline: z.string(),
  area: z.string(),
  sender: z.string(),
  url: z.string().check(
    z.refine((url) => {
      return /^https:\/\/sachet\.ndma\.gov\.in\/cap_public_website\/FetchXMLFile\?identifier=\d{8,24}$/u.test(
        url,
      );
    }),
  ),
  issuedAt: z.iso.datetime(),
  startsAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  severity: z.string(),
  instruction: z.nullable(z.string()),
});

/** Validate the API response before displaying or copying source data. */
export const checkResultSchema: z.ZodMiniType<CheckResult> = z.object({
  mode: z.enum(['live', 'replay']),
  checkedAt: z.iso.datetime(),
  district: z.string(),
  region: z.string(),
  model: z.nullable(z.string()),
  sourceStatus: z.enum(['reachable', 'partial', 'unavailable', 'archive']),
  claims: z.array(
    z.discriminatedUnion('status', [
      z.object({
        status: z.literal('supported'),
        quote: z.string(),
        hazard: z.enum(hazards),
        date: z.iso.date(),
        evidence: evidenceSchema,
      }),
      z.object({
        status: z.literal('unconfirmed'),
        quote: z.string(),
        reason: z.enum([
          'outside-scope',
          'unclear-context',
          'location-mismatch',
          'no-current-match',
          'expired',
          'feed-unavailable',
        ]),
      }),
    ]),
  ),
});
