/**
 * The weather categories SignalBridge can verify. This is the single list: the Gemini response
 * schema, the API contract and the verifier all read it, so adding a hazard touches one file.
 */
export const hazards = [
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

export type Hazard = (typeof hazards)[number];

/** How each hazard is recognised in the free-text event name of an official CAP notice. */
export const hazardPatterns: Record<Hazard, RegExp> = {
  Avalanche: /\bavalanche(?:s)?\b/iu,
  'Heavy snow': /\bheavy snow(?:fall)?\b/iu,
  'Heavy rain': /\bheavy rain(?:fall)?\b/iu,
  Flood: /\b(?:flash |river |urban )?flood(?:ing|s)?\b/iu,
  Thunderstorm: /\bthunderstorm(?:s)?\b/iu,
  Lightning: /\blightning\b/iu,
  'Dense fog': /\b(?:very )?dense fog\b/iu,
  Heatwave: /\bheat\s?wave\b/iu,
  'Cold wave': /\bcold\s?wave\b/iu,
  Cyclone: /\bcyclon(?:e|ic storm)\b/iu,
  'Strong wind': /\bstrong wind(?:s)?\b/iu,
};
