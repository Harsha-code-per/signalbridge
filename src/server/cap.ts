import { XMLParser, XMLValidator } from 'fast-xml-parser';
import type { Evidence } from '../shared/contracts.js';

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

function parseNotice(
  info: Record<string, unknown>,
  base: Pick<Evidence, 'id' | 'sender' | 'issuedAt' | 'url'>,
): Evidence[] {
  const language = clean(info.language);
  if (language && !/^en(?:-|$)/iu.test(language)) return [];
  const effective = instant(info.effective) ?? base.issuedAt;
  const onset = instant(info.onset) ?? effective;
  const startsAt = effective > onset ? effective : onset;
  const expiresAt = instant(info.expires);
  const area = objectList(info.area)
    .map((item) => clean(item.areaDesc))
    .filter(Boolean)
    .join(' · ');
  const event = clean(info.event);
  const headline = clean(info.headline);
  if (!event || !headline || !area || !expiresAt || expiresAt <= startsAt) return [];

  return [
    {
      ...base,
      startsAt,
      expiresAt,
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

/** Parse public, actual CAP alerts and their update or cancellation references. */
export function parseCap(xml: string, url: string): AlertRecord | null {
  if (
    !xml.includes(capNamespace) ||
    /<!DOCTYPE|<!ENTITY/iu.test(xml) ||
    XMLValidator.validate(xml) !== true
  ) {
    return null;
  }
  const document: unknown = xmlParser.parse(xml);
  const alert = objectList(objectList(document)[0]?.alert)[0];
  if (!alert || alert.status !== 'Actual' || alert.scope !== 'Public') return null;

  const id = clean(alert.identifier);
  const sender = clean(alert.sender);
  const issuedAt = instant(alert.sent);
  const kind = alert.msgType;
  if (!id || !sender || !issuedAt || (kind !== 'Alert' && kind !== 'Update' && kind !== 'Cancel')) {
    return null;
  }

  const supersedes = kind === 'Alert' ? [] : references(alert.references);
  const notices =
    kind === 'Cancel'
      ? []
      : objectList(alert.info).flatMap((info) => parseNotice(info, { id, sender, issuedAt, url }));
  return { id, sender, issuedAt, supersedes, notices };
}

/** Extract only identifiers from SACHET's HTML or RSS links and rebuild the official URLs. */
export function capLinks(listing: string): string[] {
  const identifiers = [...listing.matchAll(/FetchXMLFile\?identifier=(\d{8,24})(?!\d)/gu)].map(
    (match) => match[1],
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
