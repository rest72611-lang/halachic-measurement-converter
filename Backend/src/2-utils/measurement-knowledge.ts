import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type KnowledgeResponse =
  | {
      answer: string;
      mode: "direct";
    }
  | null;

type Dimension = "length" | "volume" | "weight" | "area";

type UnitDefinition = {
  id: string;
  hebrewName: string;
  plural: string;
  dimension: Dimension;
  unit?: string;
  baseUnit?: string;
  aliases: string[];
  values?: Record<string, number | null>;
  valueInKav?: number | null;
  valueInSela?: number | null;
  valueInBeitSeah?: number | null;
  derivedFrom?: {
    unitId: string;
    multiplier: number;
  };
  needsVerification?: boolean | string[];
};

type KnowledgeBase = {
  authorities?: string[];
  lengthUnits?: UnitDefinition[];
  volumeUnits?: UnitDefinition[];
  weightUnits?: UnitDefinition[];
  areaUnits?: UnitDefinition[];
};

type UnitMatch = {
  unit: UnitDefinition;
  alias: string;
  index: number;
};

const knowledge = loadKnowledgeBase();
const LENGTH_UNITS = knowledge.lengthUnits || [];
const VOLUME_UNITS = knowledge.volumeUnits || [];
const WEIGHT_UNITS = knowledge.weightUnits || [];
const AREA_UNITS = knowledge.areaUnits || [];
const ALL_UNITS = [...AREA_UNITS, ...VOLUME_UNITS, ...WEIGHT_UNITS, ...LENGTH_UNITS];
const AUTHORITIES = knowledge.authorities || collectAuthorities(LENGTH_UNITS);

export function resolveKnowledgeQuery(query: string): KnowledgeResponse {
  const normalizedQuery = normalizeQuery(query);

  if (!normalizedQuery) {
    return null;
  }

  const matchedUnits = detectUnits(normalizedQuery);

  if (matchedUnits.length === 0) {
    return null;
  }

  const distinctDimensions = new Set(matchedUnits.map((item) => item.unit.dimension));

  if (distinctDimensions.size > 1) {
    return {
      answer: "אי אפשר להמיר ישירות בין יחידות מסוגים שונים בלי מקור או נוסחה מפורשת. למשל, אין המרה פשוטה בין אורך לנפח או בין נפח למשקל.",
      mode: "direct"
    };
  }

  const dimension = matchedUnits[0].unit.dimension;
  const authority = extractAuthority(normalizedQuery);
  const quantity = extractQuantity(normalizedQuery);

  if (matchedUnits.length >= 2) {
    const conversion = inferConversionDirection(normalizedQuery, matchedUnits);

    if (!conversion) {
      return null;
    }

    if (dimension === "volume") {
      return buildBaseConversionResponse(conversion.fromUnit, conversion.toUnit, "valueInKav", quantity);
    }

    if (dimension === "weight") {
      return buildBaseConversionResponse(conversion.fromUnit, conversion.toUnit, "valueInSela", quantity);
    }

    if (dimension === "area") {
      return buildBaseConversionResponse(conversion.fromUnit, conversion.toUnit, "valueInBeitSeah", quantity);
    }

    return buildLengthConversionResponse(conversion.fromUnit, conversion.toUnit, quantity, authority);
  }

  const singleUnit = matchedUnits[0].unit;

  if (singleUnit.dimension === "length") {
    return buildSingleLengthResponse(singleUnit, quantity, authority);
  }

  if (singleUnit.dimension === "volume") {
    return buildSingleBaseUnitResponse(singleUnit, quantity, "valueInKav", "קב");
  }

  if (singleUnit.dimension === "weight") {
    return buildSingleBaseUnitResponse(singleUnit, quantity, "valueInSela", "סלע");
  }

  return buildSingleBaseUnitResponse(singleUnit, quantity, "valueInBeitSeah", "בית סאה");
}

function loadKnowledgeBase(): KnowledgeBase {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const rootDir = path.resolve(__dirname, "../../..");
  const knowledgePath = path.resolve(rootDir, "knowledge/halachic-measurements.json");

  const raw = fs.readFileSync(knowledgePath, "utf8");
  return JSON.parse(raw) as KnowledgeBase;
}

function collectAuthorities(units: UnitDefinition[]): string[] {
  return [...new Set(units.flatMap((unit) => Object.keys(unit.values || {})))];
}

function normalizeQuery(query: string): string {
  return query
    .trim()
    .toLowerCase()
    .replace(/[?"'.,]/g, " ")
    .replace(/ס\s*מ/g, "סמ")
    .replace(/ס\"מ/g, "סמ")
    .replace(/\s+/g, " ");
}

function detectUnits(query: string): UnitMatch[] {
  const matches = ALL_UNITS.flatMap((unit) =>
    unit.aliases
      .map((alias) => ({
        unit,
        alias,
        index: query.indexOf(alias.toLowerCase())
      }))
      .filter((item) => item.index >= 0)
  ).sort((left, right) => {
    if (left.index !== right.index) {
      return left.index - right.index;
    }

    return right.alias.length - left.alias.length;
  });

  const uniqueMatches: UnitMatch[] = [];

  for (const match of matches) {
    const overlaps = uniqueMatches.some(
      (item) =>
        match.index < item.index + item.alias.length &&
        item.index < match.index + match.alias.length
    );

    if (!overlaps) {
      uniqueMatches.push(match);
    }
  }

  return uniqueMatches.sort((left, right) => left.index - right.index);
}

function extractAuthority(query: string): string | null {
  const authorityAliases: Array<{ authority: string; aliases: string[] }> = [
    { authority: "חזון איש", aliases: ["חזון איש", "החזון איש"] },
    { authority: "רבי חיים נאה", aliases: ["רבי חיים נאה", "חיים נאה", "הגרח נאה", "גרח נאה"] },
    { authority: "רמבם", aliases: ["רמבם", "רמב\"ם", "הרמבם", "הרמב\"ם"] },
    { authority: "אגרות משה", aliases: ["אגרות משה", "אגמ", "אגרות משה"] },
    { authority: "צלח", aliases: ["צלח", "צל\"ח"] },
    { authority: "חתם סופר", aliases: ["חתם סופר", "חת\"ס"] }
  ];

  for (const item of authorityAliases) {
    if (item.aliases.some((alias) => query.includes(alias.toLowerCase()))) {
      return item.authority;
    }
  }

  return null;
}

function extractQuantity(query: string): number {
  const match = query.match(/(?:^|\s)(\d+(?:\.\d+)?)(?:\s|$)/);

  if (!match) {
    return 1;
  }

  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function inferConversionDirection(query: string, matches: UnitMatch[]): { fromUnit: UnitDefinition; toUnit: UnitDefinition } | null {
  if (matches.length < 2) {
    return null;
  }

  const [first, second] = matches;

  if (query.includes("יש ב") || query.includes("יש בתוך")) {
    return {
      fromUnit: second.unit,
      toUnit: first.unit
    };
  }

  if (query.startsWith("כמה ") && !query.startsWith("כמה זה") && !query.startsWith("כמה הם") && !query.startsWith("כמה הן")) {
    return {
      fromUnit: second.unit,
      toUnit: first.unit
    };
  }

  return {
    fromUnit: first.unit,
    toUnit: second.unit
  };
}

function buildBaseConversionResponse(
  fromUnit: UnitDefinition,
  toUnit: UnitDefinition,
  valueKey: "valueInKav" | "valueInSela" | "valueInBeitSeah",
  quantity: number
): KnowledgeResponse {
  const fromValue = getBaseValue(fromUnit, valueKey);
  const toValue = getBaseValue(toUnit, valueKey);

  if (fromValue === null || toValue === null) {
    return buildNotVerifiedResponse(fromUnit, toUnit);
  }

  const result = quantity * (fromValue / toValue);

  return {
    answer: formatConversionAnswer(quantity, fromUnit, result, toUnit),
    mode: "direct"
  };
}

function buildLengthConversionResponse(
  fromUnit: UnitDefinition,
  toUnit: UnitDefinition,
  quantity: number,
  authority: string | null
): KnowledgeResponse {
  if (authority) {
    const fromValue = resolveLengthValue(fromUnit, authority);
    const toValue = resolveLengthValue(toUnit, authority);

    if (fromValue === null || toValue === null) {
      return buildNotVerifiedResponse(fromUnit, toUnit, authority);
    }

    const result = quantity * (fromValue / toValue);

    return {
      answer: `${formatConversionAnswer(quantity, fromUnit, result, toUnit)} לפי ${authority}.`,
      mode: "direct"
    };
  }

  const notes = AUTHORITIES
    .map((item) => {
      const fromValue = resolveLengthValue(fromUnit, item);
      const toValue = resolveLengthValue(toUnit, item);

      if (fromValue === null || toValue === null) {
        return null;
      }

      const result = quantity * (fromValue / toValue);
      return `${item}: ${formatConversionAnswer(quantity, fromUnit, result, toUnit)}`;
    })
    .filter((item): item is string => Boolean(item));

  if (notes.length === 0) {
    return buildNotVerifiedResponse(fromUnit, toUnit);
  }

  const allSame = notes.every((item) => item.endsWith(notes[0].split(": ")[1]));

  return {
    answer: allSame ? notes[0].split(": ")[1] : `יש כמה שיטות. ${notes.join(". ")}.`,
    mode: "direct"
  };
}

function buildSingleLengthResponse(unit: UnitDefinition, quantity: number, authority: string | null): KnowledgeResponse {
  if (authority) {
    const unitValue = resolveLengthValue(unit, authority);

    if (unitValue === null) {
      return buildNotVerifiedResponse(unit, undefined, authority);
    }

    const total = quantity * unitValue;

    return {
      answer: `${formatNumber(quantity)} ${pluralizeUnit(unit, quantity)} לפי ${authority} ${quantity === 1 ? "הוא" : "הם"} ${formatNumber(total)} ס״מ.`,
      mode: "direct"
    };
  }

  const notes = AUTHORITIES
    .map((item) => {
      const unitValue = resolveLengthValue(unit, item);

      if (unitValue === null) {
        return null;
      }

      return `${item}: ${formatNumber(quantity * unitValue)} ס״מ`;
    })
    .filter((item): item is string => Boolean(item));

  if (notes.length === 0) {
    return buildNotVerifiedResponse(unit);
  }

  return {
    answer: `${formatNumber(quantity)} ${pluralizeUnit(unit, quantity)} מופיעים בכמה שיטות. ${notes.join(". ")}.`,
    mode: "direct"
  };
}

function buildSingleBaseUnitResponse(
  unit: UnitDefinition,
  quantity: number,
  valueKey: "valueInKav" | "valueInSela" | "valueInBeitSeah",
  baseUnitLabel: string
): KnowledgeResponse {
  const baseValue = getBaseValue(unit, valueKey);

  if (baseValue === null) {
    return buildNotVerifiedResponse(unit);
  }

  return {
    answer: `${formatNumber(quantity)} ${pluralizeUnit(unit, quantity)} הם ${formatNumber(quantity * baseValue)} ${baseUnitLabel}.`,
    mode: "direct"
  };
}

function getBaseValue(unit: UnitDefinition, valueKey: "valueInKav" | "valueInSela" | "valueInBeitSeah"): number | null {
  const value = unit[valueKey];
  return typeof value === "number" ? value : null;
}

function resolveLengthValue(unit: UnitDefinition, authority: string): number | null {
  const directValue = unit.values?.[authority];

  if (typeof directValue === "number") {
    return directValue;
  }

  if (!unit.derivedFrom) {
    return null;
  }

  const parent = LENGTH_UNITS.find((item) => item.id === unit.derivedFrom?.unitId);

  if (!parent) {
    return null;
  }

  const parentValue = resolveLengthValue(parent, authority);

  if (parentValue === null) {
    return null;
  }

  return parentValue * unit.derivedFrom.multiplier;
}

function buildNotVerifiedResponse(fromUnit: UnitDefinition, toUnit?: UnitDefinition, authority?: string): KnowledgeResponse {
  const target = toUnit ? `${fromUnit.hebrewName} ל${toUnit.hebrewName}` : fromUnit.hebrewName;
  const authorityText = authority ? ` לפי ${authority}` : "";

  return {
    answer: `המידע עבור ${target}${authorityText} קיים במבנה הטבלאות, אבל הערך המדויק עדיין מסומן כטעון אימות מול קובצי המקור/OCR.`,
    mode: "direct"
  };
}

function formatConversionAnswer(quantity: number, fromUnit: UnitDefinition, result: number, toUnit: UnitDefinition): string {
  if (quantity === 1) {
    return `${formatNumber(result)} ${pluralizeUnit(toUnit, result)} יש ב${fromUnit.hebrewName}`;
  }

  return `${formatNumber(quantity)} ${pluralizeUnit(fromUnit, quantity)} הם ${formatNumber(result)} ${pluralizeUnit(toUnit, result)}`;
}

function pluralizeUnit(unit: UnitDefinition, amount: number): string {
  return amount === 1 ? unit.hebrewName : unit.plural;
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }

  return value.toFixed(6).replace(/\.?0+$/, "");
}
