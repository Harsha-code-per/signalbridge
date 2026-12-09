import { describe, expect, it } from 'vitest';
import { capLinks, currentNotices, parseCap } from '../../src/server/adapters/cap.js';
import { capHeader, capMessage, notice, now } from '../fixtures.js';

describe('CAP alert parsing', () => {
  it('takes the later of effective and onset, then preserves the source fields', () => {
    expect(parseCap(capMessage, notice.url)?.notices).toEqual([notice]);
  });

  it.each([
    '<other/>',
    capHeader,
    `<!DOCTYPE alert [<!ENTITY test "ignored">]>${capMessage}`,
    capMessage.replace('Actual', 'Exercise'),
    capMessage.replace('Public', 'Private'),
    capMessage.replace('>Alert<', '>Ack<'),
    capMessage.replace('2026-12-09T16:30:00+05:30', 'not a timestamp'),
  ])('ignores malformed, untrusted, or ineligible CAP %s', (xml) => {
    expect(parseCap(xml, notice.url)).toBeNull();
  });

  it.each([
    capMessage.replace('en-IN', 'hi-IN'),
    capMessage.replace(notice.headline, ''),
    capMessage.replace('2026-12-10T17:30:00+05:30', '2026-12-08T17:30:00+05:30'),
  ])('withholds evidence when the alert lacks an eligible info block', (xml) => {
    expect(parseCap(xml, notice.url)?.notices).toEqual([]);
  });

  it('removes a record referenced by an actual public cancellation', () => {
    const base = parseCap(capMessage, notice.url)!;
    const cancellation = parseCap(
      `${capHeader}
      <cap:identifier>cancel-1</cap:identifier><cap:sender>Jammu-and-Kashmir-SDMA</cap:sender>
      <cap:sent>2026-12-09T18:10:00+05:30</cap:sent><cap:status>Actual</cap:status>
      <cap:msgType>Cancel</cap:msgType><cap:scope>Public</cap:scope>
      <cap:references>Jammu-and-Kashmir-SDMA,weather-1,2026-12-09T16:30:00+05:30 invalid</cap:references>
      </cap:alert>`,
      notice.url,
    )!;
    expect(currentNotices([base, cancellation], now)).toEqual([]);
    expect(currentNotices([base, cancellation], Date.parse('2026-12-09T12:00:00Z'))).toEqual([
      notice,
    ]);
  });

  it('uses the newest instance of a duplicated sender and CAP identifier', () => {
    const record = parseCap(capMessage, notice.url)!;
    const revised = { ...record, issuedAt: '2026-12-09T13:00:00.000Z', notices: [] };
    expect(currentNotices([record, revised, record], now)).toEqual([]);
  });

  it('rebuilds trusted links from identifiers and ignores duplicate, oversized and malformed IDs', () => {
    expect(
      capLinks(`FetchXMLFile?identifier=1796810711594011
      https://foreign.invalid/FetchXMLFile?identifier=1796810711594011
      FetchXMLFile?identifier=999999999999999999999999999 FetchXMLFile?identifier=1`),
    ).toEqual([notice.url]);
  });
});
