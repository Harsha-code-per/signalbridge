import type { Claim, Evidence } from '../src/shared/contracts.js';

export const now = Date.parse('2026-12-09T14:00:00Z');

export const advisory: Claim = {
  quote: 'Avalanche advisory for Baramulla today.',
  kind: 'advisory',
  hazard: 'Avalanche',
  location: 'Baramulla',
  date: null,
  hasUnresolvedContext: false,
};

export const notice: Evidence = {
  id: 'weather-1',
  event: 'Avalanche',
  headline: 'An avalanche advisory applies above 2,500 metres in Baramulla.',
  area: 'Baramulla district of Jammu and Kashmir',
  sender: 'Jammu-and-Kashmir-SDMA',
  url: 'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1796810711594011',
  issuedAt: '2026-12-09T11:00:00.000Z',
  startsAt: '2026-12-09T12:00:00.000Z',
  expiresAt: '2026-12-10T12:00:00.000Z',
  severity: 'Moderate',
  instruction: 'Read the issuing authority’s full advisory.',
};

export const capHeader = '<cap:alert xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2">';
export const capMessage = `${capHeader}
<cap:identifier>weather-1</cap:identifier><cap:sender>Jammu-and-Kashmir-SDMA</cap:sender>
<cap:sent>2026-12-09T16:30:00+05:30</cap:sent>
<cap:status>Actual</cap:status><cap:msgType>Alert</cap:msgType><cap:scope>Public</cap:scope>
<cap:info><cap:language>en-IN</cap:language><cap:event>Avalanche</cap:event>
<cap:effective>2026-12-09T17:30:00+05:30</cap:effective><cap:onset>2026-12-09T16:30:00+05:30</cap:onset>
<cap:expires>2026-12-10T17:30:00+05:30</cap:expires><cap:severity>Moderate</cap:severity>
<cap:headline>${notice.headline}</cap:headline>
<cap:instruction>${notice.instruction}</cap:instruction>
<cap:area><cap:areaDesc>${notice.area}</cap:areaDesc></cap:area></cap:info></cap:alert>`;
