export interface EthiopianLocationSeed {
  code: string;
  regionEn: string;
  regionAm: string;
  cityEn: string;
  cityAm: string;
  subCityEn: string | null;
  subCityAm: string | null;
  woredaEn: string | null;
  woredaAm: string | null;
  sortOrder: number;
}

export interface RegionPair {
  regionEn: string;
  regionAm: string;
}

export const ETHIOPIA_REGION_PAIRS: RegionPair[] = [
  { regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ' },
  { regionEn: 'Oromia', regionAm: 'ኦሮሚያ' },
  { regionEn: 'Amhara', regionAm: 'አማራ' },
  { regionEn: 'Sidama', regionAm: 'ሲዳማ' },
  { regionEn: 'Tigray', regionAm: 'ትግራይ' },
  { regionEn: 'Dire Dawa', regionAm: 'ድሬዳዋ' },
  { regionEn: 'Harari', regionAm: 'ሐረሪ' },
  { regionEn: 'Somali', regionAm: 'ሶማሌ' },
  { regionEn: 'Central Ethiopia', regionAm: 'ማዕከላዊ ኢትዮጵያ' },
  { regionEn: 'South Ethiopia', regionAm: 'ደቡብ ኢትዮጵያ' },
  { regionEn: 'South West Ethiopia', regionAm: 'ደቡብ ምዕራብ ኢትዮጵያ' },
  { regionEn: 'Benishangul-Gumuz', regionAm: 'ቤንሻንጉል ጉሙዝ' },
  { regionEn: 'Gambela', regionAm: 'ጋምቤላ' },
  { regionEn: 'Afar', regionAm: 'አፋር' },
];

export const ETHIOPIA_LOCATION_CATALOG: EthiopianLocationSeed[] = [
  // Addis Ababa (All 11 Sub-cities)
  { code: 'et-aa-bole', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Bole', subCityAm: 'ቦሌ', woredaEn: 'Woreda 03', woredaAm: 'ወረዳ 03', sortOrder: 1 },
  { code: 'et-aa-yeka', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Yeka', subCityAm: 'የካ', woredaEn: 'Woreda 08', woredaAm: 'ወረዳ 08', sortOrder: 2 },
  { code: 'et-aa-kirkos', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Kirkos', subCityAm: 'ቂርቆስ', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 3 },
  { code: 'et-aa-arada', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Arada', subCityAm: 'አራዳ', woredaEn: 'Woreda 06', woredaAm: 'ወረዳ 06', sortOrder: 13 },
  { code: 'et-aa-lideta', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Lideta', subCityAm: 'ልደታ', woredaEn: 'Woreda 04', woredaAm: 'ወረዳ 04', sortOrder: 14 },
  { code: 'et-aa-nifassilk', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Nifas Silk-Lafto', subCityAm: 'ንፋስ ስልክ ላፍቶ', woredaEn: 'Woreda 05', woredaAm: 'ወረዳ 05', sortOrder: 15 },
  { code: 'et-aa-kolfe', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Kolfe Keranio', subCityAm: 'ኮልፌ ቀራኒዮ', woredaEn: 'Woreda 07', woredaAm: 'ወረዳ 07', sortOrder: 16 },
  { code: 'et-aa-akaky', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Akaky Kaliti', subCityAm: 'አቃቂ ቃሊቲ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 17 },
  { code: 'et-aa-gullele', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Gullele', subCityAm: 'ጉለሌ', woredaEn: 'Woreda 09', woredaAm: 'ወረዳ 09', sortOrder: 18 },
  { code: 'et-aa-addisketema', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Addis Ketema', subCityAm: 'አዲስ ከተማ', woredaEn: 'Woreda 03', woredaAm: 'ወረዳ 03', sortOrder: 19 },
  { code: 'et-aa-lemikura', regionEn: 'Addis Ababa', regionAm: 'አዲስ አበባ', cityEn: 'Addis Ababa', cityAm: 'አዲስ አበባ', subCityEn: 'Lemi Kura', subCityAm: 'ለሚ ኩራ', woredaEn: 'Woreda 10', woredaAm: 'ወረዳ 10', sortOrder: 20 },

  // Oromia
  { code: 'et-or-adama', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Adama', cityAm: 'አዳማ', subCityEn: 'Bole Sub-city', subCityAm: 'ቦሌ ክፍለ ከተማ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 4 },
  { code: 'et-or-bishoftu', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Bishoftu', cityAm: 'ቢሾፍቱ', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 04', woredaAm: 'ወረዳ 04', sortOrder: 5 },
  { code: 'et-or-jimma', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Jimma', cityAm: 'ጅማ', subCityEn: 'Hermata', subCityAm: 'ሄርማታ', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 6 },
  { code: 'et-or-shashamane', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Shashamane', cityAm: 'ሻሸመኔ', subCityEn: 'Arada', subCityAm: 'አራዳ', woredaEn: 'Woreda 03', woredaAm: 'ወረዳ 03', sortOrder: 21 },
  { code: 'et-or-nekemte', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Nekemte', cityAm: 'ነቀምቴ', subCityEn: 'Bake Jama', subCityAm: 'በኬ ጃማ', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 22 },
  { code: 'et-or-ambo', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Ambo', cityAm: 'አምቦ', subCityEn: 'Awaro', subCityAm: 'አዋሮ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 23 },
  { code: 'et-or-sebeta', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Sebeta', cityAm: 'ሰበታ', subCityEn: 'Alemgena', subCityAm: 'አለምገና', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 24 },
  { code: 'et-or-burayu', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Burayu', cityAm: 'ቡራዩ', subCityEn: 'Gefersa', subCityAm: 'ገፈርሳ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 25 },
  { code: 'et-or-balerobe', regionEn: 'Oromia', regionAm: 'ኦሮሚያ', cityEn: 'Bale Robe', cityAm: 'ባሌ ሮቤ', subCityEn: 'Robe Central', subCityAm: 'ሮቤ ማዕከል', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 26 },

  // Amhara
  { code: 'et-am-bahirdar', regionEn: 'Amhara', regionAm: 'አማራ', cityEn: 'Bahir Dar', cityAm: 'ባሕር ዳር', subCityEn: 'Belay Zeleke', subCityAm: 'በላይ ዘለቀ', woredaEn: 'Woreda 05', woredaAm: 'ወረዳ 05', sortOrder: 7 },
  { code: 'et-am-gondar', regionEn: 'Amhara', regionAm: 'አማራ', cityEn: 'Gondar', cityAm: 'ጎንደር', subCityEn: 'Maraki', subCityAm: 'ማራኪ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 8 },
  { code: 'et-am-dessie', regionEn: 'Amhara', regionAm: 'አማራ', cityEn: 'Dessie', cityAm: 'ደሴ', subCityEn: 'Buanbua Wuha', subCityAm: 'ቧንቧ ውሃ', woredaEn: 'Woreda 04', woredaAm: 'ወረዳ 04', sortOrder: 27 },
  { code: 'et-am-kombolcha', regionEn: 'Amhara', regionAm: 'አማራ', cityEn: 'Kombolcha', cityAm: 'ኮምቦልቻ', subCityEn: 'Piassa', subCityAm: 'ፒያሳ', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 28 },
  { code: 'et-am-debrebirhan', regionEn: 'Amhara', regionAm: 'አማራ', cityEn: 'Debre Birhan', cityAm: 'ደብረ ብርሃን', subCityEn: 'Tebasie', subCityAm: 'ጠባሴ', woredaEn: 'Woreda 03', woredaAm: 'ወረዳ 03', sortOrder: 29 },
  { code: 'et-am-debremarkos', regionEn: 'Amhara', regionAm: 'አማራ', cityEn: 'Debre Markos', cityAm: 'ደብረ ማርቆስ', subCityEn: 'Nigus Tekle Haymanot', subCityAm: 'ንጉስ ተክለ ሃይማኖት', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 30 },
  { code: 'et-am-lalibela', regionEn: 'Amhara', regionAm: 'አማራ', cityEn: 'Lalibela', cityAm: 'ላሊበላ', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 31 },

  // Sidama
  { code: 'et-sd-hawassa', regionEn: 'Sidama', regionAm: 'ሲዳማ', cityEn: 'Hawassa', cityAm: 'ሐዋሳ', subCityEn: 'Tabor', subCityAm: 'ታቦር', woredaEn: 'Woreda 03', woredaAm: 'ወረዳ 03', sortOrder: 9 },
  { code: 'et-sd-yirgalem', regionEn: 'Sidama', regionAm: 'ሲዳማ', cityEn: 'Yirgalem', cityAm: 'ይርጋለም', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 32 },

  // Tigray
  { code: 'et-tg-mekelle', regionEn: 'Tigray', regionAm: 'ትግራይ', cityEn: 'Mekelle', cityAm: 'መቐለ', subCityEn: 'Hawelti', subCityAm: 'ሓወልቲ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 11 },
  { code: 'et-tg-adigrat', regionEn: 'Tigray', regionAm: 'ትግራይ', cityEn: 'Adigrat', cityAm: 'ዓዲግራት', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 33 },
  { code: 'et-tg-shire', regionEn: 'Tigray', regionAm: 'ትግራይ', cityEn: 'Shire Indasilassie', cityAm: 'ሽረ እንዳስላሴ', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 34 },
  { code: 'et-tg-axum', regionEn: 'Tigray', regionAm: 'ትግራይ', cityEn: 'Axum', cityAm: 'አክሱም', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 35 },

  // Dire Dawa & Harari
  { code: 'et-dd-diredawa', regionEn: 'Dire Dawa', regionAm: 'ድሬዳዋ', cityEn: 'Dire Dawa', cityAm: 'ድሬዳዋ', subCityEn: 'Kezira', subCityAm: 'ከዚራ', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 10 },
  { code: 'et-dd-sabian', regionEn: 'Dire Dawa', regionAm: 'ድሬዳዋ', cityEn: 'Dire Dawa', cityAm: 'ድሬዳዋ', subCityEn: 'Sabian', subCityAm: 'ሳቢያን', woredaEn: 'Woreda 05', woredaAm: 'ወረዳ 05', sortOrder: 36 },
  { code: 'et-hr-harar', regionEn: 'Harari', regionAm: 'ሐረሪ', cityEn: 'Harar', cityAm: 'ሐረር', subCityEn: 'Jugol', subCityAm: 'ጀጎል', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 12 },

  // Somali
  { code: 'et-sm-jigjiga', regionEn: 'Somali', regionAm: 'ሶማሌ', cityEn: 'Jigjiga', cityAm: 'ጅግጅጋ', subCityEn: 'Kebele 04', subCityAm: 'ቀበሌ 04', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 37 },
  { code: 'et-sm-gode', regionEn: 'Somali', regionAm: 'ሶማሌ', cityEn: 'Gode', cityAm: 'ጎዴ', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 38 },

  // Central Ethiopia
  { code: 'et-ce-hossana', regionEn: 'Central Ethiopia', regionAm: 'ማዕከላዊ ኢትዮጵያ', cityEn: 'Hossana', cityAm: 'ሆሳዕና', subCityEn: 'Sech Duna', subCityAm: 'ሴች ዱና', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 39 },
  { code: 'et-ce-wolkite', regionEn: 'Central Ethiopia', regionAm: 'ማዕከላዊ ኢትዮጵያ', cityEn: 'Wolkite', cityAm: 'ወልቂጤ', subCityEn: 'Bekur', subCityAm: 'በኩር', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 40 },
  { code: 'et-ce-butajira', regionEn: 'Central Ethiopia', regionAm: 'ማዕከላዊ ኢትዮጵያ', cityEn: 'Butajira', cityAm: 'ቡታጅራ', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 41 },

  // South Ethiopia
  { code: 'et-se-arbaminch', regionEn: 'South Ethiopia', regionAm: 'ደቡብ ኢትዮጵያ', cityEn: 'Arba Minch', cityAm: 'አርባ ምንጭ', subCityEn: 'Sikela', subCityAm: 'ሲቀላ', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 42 },
  { code: 'et-se-wolaitasodo', regionEn: 'South Ethiopia', regionAm: 'ደቡብ ኢትዮጵያ', cityEn: 'Wolaita Sodo', cityAm: 'ወላይታ ሶዶ', subCityEn: 'Merkato', subCityAm: 'መርካቶ', woredaEn: 'Woreda 03', woredaAm: 'ወረዳ 03', sortOrder: 43 },
  { code: 'et-se-dilla', regionEn: 'South Ethiopia', regionAm: 'ደቡብ ኢትዮጵያ', cityEn: 'Dilla', cityAm: 'ዲላ', subCityEn: 'Chichu', subCityAm: 'ጪቹ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 44 },

  // South West, Benishangul-Gumuz, Gambela, Afar
  { code: 'et-sw-bonga', regionEn: 'South West Ethiopia', regionAm: 'ደቡብ ምዕራብ ኢትዮጵያ', cityEn: 'Bonga', cityAm: 'ቦንጋ', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 45 },
  { code: 'et-sw-mizantefri', regionEn: 'South West Ethiopia', regionAm: 'ደቡብ ምዕራብ ኢትዮጵያ', cityEn: 'Mizan Teferi', cityAm: 'ሚዛን ተፈሪ', subCityEn: 'Aman', subCityAm: 'አማን', woredaEn: 'Woreda 02', woredaAm: 'ወረዳ 02', sortOrder: 46 },
  { code: 'et-bg-assosa', regionEn: 'Benishangul-Gumuz', regionAm: 'ቤንሻንጉል ጉሙዝ', cityEn: 'Assosa', cityAm: 'አሶሳ', subCityEn: 'Central', subCityAm: 'ማዕከላዊ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 47 },
  { code: 'et-gm-gambela', regionEn: 'Gambela', regionAm: 'ጋምቤላ', cityEn: 'Gambela', cityAm: 'ጋምቤላ', subCityEn: 'Newland', subCityAm: 'ኒውላንድ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 48 },
  { code: 'et-af-semera', regionEn: 'Afar', regionAm: 'አፋር', cityEn: 'Semera', cityAm: 'ሰመራ', subCityEn: 'Logiya', subCityAm: 'ሎጊያ', woredaEn: 'Woreda 01', woredaAm: 'ወረዳ 01', sortOrder: 49 },
];

export function normalizeTextKey(val?: string | null): string {
  return (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeWoredaPair(
  woredaAm?: string | null,
  woredaEn?: string | null
): { woredaAm: string | null; woredaEn: string | null } {
  const rawAm = (woredaAm || '').trim();
  const rawEn = (woredaEn || '').trim();
  if (!rawAm && !rawEn) return { woredaAm: null, woredaEn: null };

  const source = rawEn || rawAm;
  const numMatch = source.match(/^(?:woreda|ወረዳ)?\s*0*(\d{1,3})$/i);
  if (numMatch) {
    const padded = numMatch[1].padStart(2, '0');
    return {
      woredaEn: `Woreda ${padded}`,
      woredaAm: `ወረዳ ${padded}`,
    };
  }

  return {
    woredaAm: rawAm || rawEn,
    woredaEn: rawEn || rawAm,
  };
}

export function searchEthiopianCatalog(
  query: string,
  regionEnFilter?: string
): EthiopianLocationSeed[] {
  const q = normalizeTextKey(query);
  const reg = normalizeTextKey(regionEnFilter);

  return ETHIOPIA_LOCATION_CATALOG.filter((item) => {
    if (reg && normalizeTextKey(item.regionEn) !== reg) return false;
    if (!q) return true;
    const haystack = [
      item.regionEn,
      item.regionAm,
      item.cityEn,
      item.cityAm,
      item.subCityEn || '',
      item.subCityAm || '',
      item.woredaEn || '',
      item.woredaAm || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export interface PartialLocationInput {
  query?: string;
  regionAm?: string | null;
  regionEn?: string | null;
  cityAm?: string | null;
  cityEn?: string | null;
  subCityAm?: string | null;
  subCityEn?: string | null;
  woredaAm?: string | null;
  woredaEn?: string | null;
}

export function autoFillEthiopianLocation(input: PartialLocationInput): {
  regionAm: string;
  regionEn: string;
  cityAm: string;
  cityEn: string;
  subCityAm: string | null;
  subCityEn: string | null;
  woredaAm: string | null;
  woredaEn: string | null;
  matchedFromCatalog: boolean;
} {
  const rAm = (input.regionAm || '').trim();
  const rEn = (input.regionEn || '').trim();
  const cAm = (input.cityAm || '').trim();
  const cEn = (input.cityEn || '').trim();
  const sAm = (input.subCityAm || '').trim();
  const sEn = (input.subCityEn || '').trim();
  const q = (input.query || '').trim();

  // 1. Try exact or best catalog match on sub-city, city, or free-text query
  const candidates = [sAm, sEn, cAm, cEn, q].filter(Boolean);
  let matched: EthiopianLocationSeed | undefined;

  for (const term of candidates) {
    const norm = normalizeTextKey(term);
    matched =
      ETHIOPIA_LOCATION_CATALOG.find(
        (loc) =>
          normalizeTextKey(loc.subCityAm) === norm ||
          normalizeTextKey(loc.subCityEn) === norm ||
          normalizeTextKey(loc.cityAm) === norm ||
          normalizeTextKey(loc.cityEn) === norm
      ) ??
      ETHIOPIA_LOCATION_CATALOG.find(
        (loc) =>
          normalizeTextKey(loc.cityAm).includes(norm) ||
          normalizeTextKey(loc.cityEn).includes(norm) ||
          normalizeTextKey(loc.subCityAm).includes(norm) ||
          normalizeTextKey(loc.subCityEn).includes(norm)
      );
    if (matched) break;
  }

  // 2. Match region if specified in one language
  const regionMatch = ETHIOPIA_REGION_PAIRS.find(
    (rp) =>
      (rAm && normalizeTextKey(rp.regionAm) === normalizeTextKey(rAm)) ||
      (rEn && normalizeTextKey(rp.regionEn) === normalizeTextKey(rEn))
  );

  const resolvedRegionEn = rEn || matched?.regionEn || regionMatch?.regionEn || rAm || 'Ethiopia';
  const resolvedRegionAm = rAm || matched?.regionAm || regionMatch?.regionAm || rEn || 'ኢትዮጵያ';

  const resolvedCityEn = cEn || matched?.cityEn || cAm || q || '';
  const resolvedCityAm = cAm || matched?.cityAm || cEn || q || '';

  const resolvedSubCityEn = sEn || (matched && (cEn === matched.cityEn || cAm === matched.cityAm || sAm === matched.subCityAm || q) ? matched.subCityEn : null) || (sAm || null);
  const resolvedSubCityAm = sAm || (matched && (cEn === matched.cityEn || cAm === matched.cityAm || sEn === matched.subCityEn || q) ? matched.subCityAm : null) || (sEn || null);

  const woredaInputAm = (input.woredaAm || '').trim() || (matched && !input.woredaEn ? matched.woredaAm : '') || null;
  const woredaInputEn = (input.woredaEn || '').trim() || (matched && !input.woredaAm ? matched.woredaEn : '') || null;
  const woredaPair = normalizeWoredaPair(woredaInputAm, woredaInputEn);

  return {
    regionAm: resolvedRegionAm,
    regionEn: resolvedRegionEn,
    cityAm: resolvedCityAm,
    cityEn: resolvedCityEn,
    subCityAm: resolvedSubCityAm,
    subCityEn: resolvedSubCityEn,
    woredaAm: woredaPair.woredaAm,
    woredaEn: woredaPair.woredaEn,
    matchedFromCatalog: Boolean(matched),
  };
}

export function buildLocationSignature(loc: {
  cityEn?: string | null;
  subCityEn?: string | null;
  woredaEn?: string | null;
}): string {
  return [
    normalizeTextKey(loc.cityEn),
    normalizeTextKey(loc.subCityEn),
    normalizeTextKey(loc.woredaEn),
  ].join('|');
}

export function findMissingCatalogLocations(
  existing: Array<{
    code?: string | null;
    cityEn?: string | null;
    subCityEn?: string | null;
    woredaEn?: string | null;
  }>,
  regionEnFilter?: string
): EthiopianLocationSeed[] {
  const existingCodes = new Set(existing.map((e) => normalizeTextKey(e.code)));
  const existingSigs = new Set(existing.map((e) => buildLocationSignature(e)));
  const regNorm = normalizeTextKey(regionEnFilter);

  return ETHIOPIA_LOCATION_CATALOG.filter((item) => {
    if (regNorm && normalizeTextKey(item.regionEn) !== regNorm) return false;
    if (existingCodes.has(normalizeTextKey(item.code))) return false;
    if (existingSigs.has(buildLocationSignature(item))) return false;
    return true;
  });
}
