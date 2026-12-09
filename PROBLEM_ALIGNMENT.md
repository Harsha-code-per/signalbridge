# Problem statement alignment

**Challenge** · From Chaos to Action: The Gemini Life Bridge

SignalBridge serves people who need to decide what to forward during severe weather, such as hostel, campus and neighborhood coordinators. A forwarded message can mix an official advisory with a closure claim. A useful briefing needs to show what source supports each part.

| Requirement                               | User-visible behavior                                                                                                                                                            | Evidence                                                                                                                                    |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Accept messy real-world input             | Paste an unstructured weather forward and select the district. The checker preserves the wording for inspection.                                                                 | [Checker](src/client/pages/workspace.tsx), [input schema](src/shared/contracts.ts)                                                          |
| Apply Gemini understanding                | Gemini identifies claim kind, hazard, place and date with exact spans from the input.                                                                                            | [Gemini extraction](src/server/adapters/extraction.ts), [model tests](tests/server/extraction.test.ts)                                      |
| Create structured output                  | Every claim gets a supported advisory or an unconfirmed reason. The briefing carries the official headline, validity window, guidance when present and source link.              | [Result contract](src/shared/contracts.ts), [evidence and briefing](src/client/components/results.tsx)                                      |
| Verify before suggesting action           | The service reads CAP alerts from NDMA SACHET. The verifier checks hazard, district and Indian civil date, then withholds support for expiry, ambiguity or an incomplete source. | [CAP](src/server/adapters/cap.ts), [verification](src/server/features/verification.ts), [decision tests](tests/server/verification.test.ts) |
| Deliver an accessible, secure working app | A keyboard-accessible browser workflow runs on the public Vercel deployment with server-side inference and a restrictive content policy.                                         | [Live app](https://signalbridge-beta.vercel.app/), [accessibility](ACCESSIBILITY.md), [security](SECURITY.md)                               |

## Example

The archived Baramulla case combines an avalanche advisory and a claim that colleges are closed. SignalBridge shows the official alert’s time window and geographic scope for the advisory. The closure remains unconfirmed. The same verifier handles live claims, using live records and the live check time. [Try the archived case](https://signalbridge-beta.vercel.app/check?example)

## Scope

The pilot supports districts in Punjab, Jammu and Kashmir, and Ladakh. An advisory match establishes that the issuing authority published a qualifying notice for that area and day. Local closures and incident reports require the relevant authority. An empty or unavailable feed is inconclusive.
