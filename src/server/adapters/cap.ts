import { XMLParser } from 'fast-xml-parser';
import { SyntaxValidator } from 'fast-xml-validator';
import type { Evidence } from '../../shared/contracts.js';

const sachetHome = 'https://sachet.ndma.gov.in/';
export const capRoot = new URL('cap_public_website/', sachetHome).href;
export const feedUrl = new URL('rss/rss_india.xml', capRoot).href;

export interface AlertRecord {
  id: string;
  sender: string;
  issuedAt: string;
  supersedes: string[];
  notices: Evidence[];
}

const xmlParser = new XMLParser({
  removeNSPrefix: true,
  parseTagValue: false,
  processEntities: false,
});

const capNamespace = 'urn:oasis:names:tc:emergency:cap:1.2';
const dateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u;

function objectList(value: unknown): Record<string, unknown>[] {
  const values: unknown[] = Array.isArray(value) ? value : [value];
  return values.filter(
    (entry): entry is Record<string, unknown> =>
      Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry),
  );
}

function clean(value: unknown): string {
  return typeof value === 'string'
    ? value.replaceAll(/\s+/gu, ' ').replaceAll('&amp;', '&').replaceAll('&quot;', '"').trim()
    : '';
}

function instant(value: unknown): string | undefined {
  const input = clean(value);
  const epoch = Date.parse(input);
  if (dateTime.test(input) && Number.isFinite(epoch)) return new Date(epoch).toISOString();
}

type NoticeBase = Pick<Evidence, 'id' | 'sender' | 'issuedAt' | 'url'>;

/** The effective window of an info block, or null when it is empty or inverted. */
function noticeWindow(info: Record<string, unknown>, issuedAt: string) {
  const effective = instant(info.effective) ?? issuedAt;
  const onset = instant(info.onset) ?? effective;
  const startsAt = effective > onset ? effective : onset;
  const expiresAt = instant(info.expires);
  return expiresAt && expiresAt > startsAt ? { startsAt, expiresAt } : null;
}

function areaText(info: Record<string, unknown>): string {
  return objectList(info.area)
    .map((item) => clean(item.areaDesc))
    .filter(Boolean)
    .join(' · ');
}

function isEnglish(info: Record<string, unknown>): boolean {
  const language = clean(info.language);
  return !language || /^en(?:-|$)/iu.test(language);
}

function parseNotice(info: Record<string, unknown>, base: NoticeBase): Evidence[] {
  const window = noticeWindow(info, base.issuedAt);
  const area = areaText(info);
  const event = clean(info.event);
  const headline = clean(info.headline);
  if (!isEnglish(info) || !window || !event || !headline || !area) return [];

  return [
    {
      ...base,
      ...window,
      area,
      event,
      headline,
      severity: clean(info.severity),
      instruction: clean(info.instruction) || null,
    },
  ];
}

function references(value: unknown): string[] {
  return clean(value)
    .split(' ')
    .flatMap((entry) => {
      const [sender, id, sent] = entry.split(',');
      return sender && id && instant(sent) ? [`${sender},${id}`] : [];
    });
}

/** Malformed XML is ordinary hostile or broken input, so it is reported as "not an alert". */
function isWellFormed(xml: string): boolean {
  try {
    return SyntaxValidator.validate(xml);
  } catch {
    return false;
  }
}

/** The single public, actual alert element of a CAP document, or null. */
function readAlertElement(xml: string): Record<string, unknown> | null {
  if (!xml.includes(capNamespace) || /<!DOCTYPE|<!ENTITY/iu.test(xml) || !isWellFormed(xml)) {
    return null;
  }
  const alert = objectList(objectList(xmlParser.parse(xml))[0]?.alert)[0];
  return alert?.status === 'Actual' && alert.scope === 'Public' ? alert : null;
}

const messageTypes = ['Alert', 'Update', 'Cancel'] as const;
type MessageType = (typeof messageTypes)[number];

function messageType(value: unknown): MessageType | undefined {
  return messageTypes.find((type) => type === value);
}

/** Parse public, actual CAP alerts and their update or cancellation references. */
export function parseCap(xml: string, url: string): AlertRecord | null {
  const alert = readAlertElement(xml);
  if (!alert) return null;

  const id = clean(alert.identifier);
  const sender = clean(alert.sender);
  const issuedAt = instant(alert.sent);
  const kind = messageType(alert.msgType);
  if (!id || !sender || !issuedAt || !kind) return null;

  const supersedes = kind === 'Alert' ? [] : references(alert.references);
  const notices =
    kind === 'Cancel'
      ? []
      : objectList(alert.info).flatMap((info) => parseNotice(info, { id, sender, issuedAt, url }));
  return { id, sender, issuedAt, supersedes, notices };
}

/** Extract only identifiers from SACHET's HTML or RSS links and rebuild the official URLs. */
export function capLinks(listing: string): string[] {
  const identifiers = [...listing.matchAll(/FetchXMLFile\?identifier=(\d{8,24})(?!\d)/gu)].flatMap(
    (match) => (match[1] ? [match[1]] : []),
  );
  return [...new Set(identifiers)].map(
    (id) => new URL(`FetchXMLFile?identifier=${id}`, capRoot).href,
  );
}

/** Keep public records that have not been replaced or withdrawn at the check time. */
export function currentNotices(records: readonly AlertRecord[], now: number): Evidence[] {
  const relevant = records.filter((record) => Date.parse(record.issuedAt) <= now);
  const superseded = new Set(relevant.flatMap((record) => record.supersedes));
  const latest = new Map<string, AlertRecord>();
  for (const record of relevant) {
    const key = `${record.sender},${record.id}`;
    const existing = latest.get(key);
    if (!existing || existing.issuedAt < record.issuedAt) latest.set(key, record);
  }
  return [...latest]
    .filter(([key]) => !superseded.has(key))
    .flatMap(([, record]) => record.notices);
}
