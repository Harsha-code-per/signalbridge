/** District-level pilot coverage. Keys are labels used in the request contract. */
export const districts = {
  'Jammu and Kashmir': [
    'Anantnag',
    'Bandipora',
    'Baramulla',
    'Budgam',
    'Doda',
    'Ganderbal',
    'Jammu',
    'Kathua',
    'Kishtwar',
    'Kulgam',
    'Kupwara',
    'Poonch',
    'Pulwama',
    'Rajouri',
    'Ramban',
    'Reasi',
    'Samba',
    'Shopian',
    'Srinagar',
    'Udhampur',
  ],
  Punjab: [
    'Amritsar',
    'Bathinda',
    'Barnala',
    'Faridkot',
    'Fatehgarh Sahib',
    'Fazilka',
    'Ferozepur',
    'Gurdaspur',
    'Hoshiarpur',
    'Jalandhar',
    'Kapurthala',
    'Ludhiana',
    'Malerkotla',
    'Mansa',
    'Moga',
    'Pathankot',
    'Patiala',
    'Rupnagar',
    'Sangrur',
    'SAS Nagar',
    'Shaheed Bhagat Singh Nagar',
    'Sri Muktsar Sahib',
    'Tarn Taran',
  ],
  Ladakh: ['Kargil', 'Leh'],
} as const;

/** A named district and its state or union territory. */
export interface Place {
  region: keyof typeof districts;
  district: string;
}

/** Convert a supported district name to the pilot's canonical location. */
export function findPlace(input: string): Place | undefined {
  const query = input.trim().toLowerCase();
  for (const [region, names] of Object.entries(districts)) {
    const district = names.find((name) => name.toLowerCase() === query);
    if (district) return { region: region as Place['region'], district };
  }
  return undefined;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Whether text names the district as whole words, ignoring case and punctuation. */
export function namesDistrict(text: string, district: string): boolean {
  return ` ${normalize(text)} `.includes(` ${normalize(district)} `);
}
