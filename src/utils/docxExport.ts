import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { DailyEntry, ProfileSettings } from '../types/ojt';
import {
  formatDarHoursLabel,
  formatDateMMDDYYYY,
  formatHoursPlain,
  formatMonthYear,
  formatTime12h,
  getCumulativeHoursThroughMonth,
  getDarFileName,
  getDaysInMonth,
  getDtrFileName,
} from './ojtMath';

export interface GeneratedDocResult {
  blob: Blob;
  fileName: string;
  usedTemplate: boolean;
}

export interface TemplateCheckResult {
  ok: boolean;
  foundTags: string[];
  missingTags: string[];
  unknownTags: string[];
  syntaxErrors: string[];
}

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function buildDarTemplateData(entry: DailyEntry, profile: ProfileSettings) {
  const hrs = entry.isIncomplete ? 0 : entry.hoursRendered;
  return {
    name: profile.name,
    date: formatDateMMDDYYYY(entry.date),
    school: profile.school,
    department: profile.department,
    hours: formatDarHoursLabel(hrs),
    rows: entry.rows.map((r) => ({
      project: r.project || 'N/a',
      task: r.task || 'N/a',
      status: r.status,
      remarks: r.remarks || '',
    })),
  };
}

function buildDtrTemplateData(
  yearMonth: string,
  entries: DailyEntry[],
  profile: ProfileSettings
) {
  const entryMap = new Map<number, DailyEntry>();
  for (const e of entries) {
    if (e.date.startsWith(`${yearMonth}-`)) {
      const dayNum = Number(e.date.slice(8, 10));
      if (!Number.isNaN(dayNum)) {
        entryMap.set(dayNum, e);
      }
    }
  }

  const totalHours = getCumulativeHoursThroughMonth(entries, yearMonth);
  const data: Record<string, string> = {
    name: profile.name,
    school: profile.school,
    position: profile.position,
    office: profile.office,
    month: formatMonthYear(yearMonth),
    total: formatHoursPlain(totalHours),
  };

  for (let day = 1; day <= 31; day++) {
    const entry = entryMap.get(day);
    if (!entry) {
      data[`in${day}`] = '';
      data[`out${day}`] = '';
      data[`hrs${day}`] = '';
    } else if (entry.isIncomplete || !entry.timeOut) {
      data[`in${day}`] = formatTime12h(entry.timeIn);
      data[`out${day}`] = '';
      data[`hrs${day}`] = '';
    } else {
      data[`in${day}`] = formatTime12h(entry.timeIn);
      data[`out${day}`] = formatTime12h(entry.timeOut);
      data[`hrs${day}`] = formatHoursPlain(entry.hoursRendered);
    }
  }

  return data;
}

function extractDocxtemplaterErrors(err: unknown): string[] {
  const e = err as {
    message?: string;
    properties?: { errors?: Array<{ properties?: { explanation?: string }; message?: string }> };
  };
  if (e?.properties?.errors && Array.isArray(e.properties.errors)) {
    return e.properties.errors.map(
      (sub) => sub.properties?.explanation || sub.message || 'Template error'
    );
  }
  return [e?.message || 'Failed to parse template'];
}

function fillTemplateBuffer(
  buffer: ArrayBuffer,
  data: Record<string, unknown>
): Blob {
  const zip = new PizZip(buffer.slice(0));
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => '',
  });
  doc.render(data);
  return doc.getZip().generate({
    type: 'blob',
    mimeType: DOCX_MIME,
  }) as Blob;
}

export function testTemplatePlaceholders(
  type: 'dar' | 'dtr',
  buffer: ArrayBuffer,
  profile: ProfileSettings
): TemplateCheckResult {
  const foundSet = new Set<string>();
  try {
    const zip = new PizZip(buffer.slice(0));
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      parser(tag: string) {
        const cleanTag = tag.trim();
        foundSet.add(cleanTag);
        return {
          get(scope: Record<string, unknown>) {
            if (cleanTag === '.') return scope;
            return scope ? scope[cleanTag] : undefined;
          },
        };
      },
      nullGetter: () => '',
    });

    const sampleData =
      type === 'dar'
        ? {
            name: profile.name,
            date: '12/17/2026',
            school: profile.school,
            department: profile.department,
            hours: '9 hours',
            rows: [
              {
                project: 'Sample Project',
                task: 'Sample Task',
                status: 'Completed',
                remarks: 'None',
              },
            ],
          }
        : buildDtrTemplateData('2026-12', [], profile);

    doc.render(sampleData);

    const foundTags = Array.from(foundSet);

    if (type === 'dar') {
      const expected = [
        'name',
        'date',
        'school',
        'department',
        'hours',
        'rows',
        'project',
        'task',
        'status',
        'remarks',
      ];
      const missingTags = expected
        .filter((t) => !foundSet.has(t))
        .map((t) => (t === 'rows' ? '#rows' : t));
      const unknownTags = foundTags.filter((t) => !expected.includes(t));
      return {
        ok: missingTags.length === 0 && unknownTags.length === 0,
        foundTags,
        missingTags,
        unknownTags,
        syntaxErrors: [],
      };
    } else {
      const expected = ['name', 'school', 'position', 'office', 'month', 'total'];
      for (let i = 1; i <= 31; i++) {
        expected.push(`in${i}`, `out${i}`, `hrs${i}`);
      }
      const missingTags = expected.filter((t) => !foundSet.has(t));
      const unknownTags = foundTags.filter((t) => !expected.includes(t));
      return {
        ok: missingTags.length === 0 && unknownTags.length === 0,
        foundTags,
        missingTags,
        unknownTags,
        syntaxErrors: [],
      };
    }
  } catch (err) {
    return {
      ok: false,
      foundTags: [],
      missingTags: [],
      unknownTags: [],
      syntaxErrors: extractDocxtemplaterErrors(err),
    };
  }
}

const NAVY_BG = '0B1930';
const NAVY_ROW = '112240';
const NAVY_ROW_ALT = '162B4D';
const LIGHT_BLUE_HEADER = '3B82F6';
const BORDER_COLOR = '2B4470';
const WHITE = 'FFFFFF';
const MUTED_LIGHT = 'CBD5E1';

function makeCell(
  text: string,
  options?: {
    fill?: string;
    bold?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    widthPct?: number;
    color?: string;
    size?: number;
  }
): TableCell {
  return new TableCell({
    width: options?.widthPct
      ? { size: options.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: {
      type: ShadingType.SOLID,
      color: options?.fill ?? NAVY_ROW,
      fill: options?.fill ?? NAVY_ROW,
    },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
      right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [
      new Paragraph({
        alignment: options?.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: options?.bold ?? false,
            color: options?.color ?? WHITE,
            size: options?.size ?? 19,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

async function generateFallbackDarDocx(
  entry: DailyEntry,
  profile: ProfileSettings
): Promise<Blob> {
  const hrs = entry.isIncomplete ? 0 : entry.hoursRendered;
  const metaRows: Array<[string, string]> = [
    ['Name', profile.name],
    ['Date', formatDateMMDDYYYY(entry.date)],
    ['School', profile.school],
    ['Department / Team', profile.department],
    ['Hours Rendered', formatDarHoursLabel(hrs)],
  ];

  const metaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: metaRows.map(
      ([label, value]) =>
        new TableRow({
          children: [
            makeCell(label, {
              fill: LIGHT_BLUE_HEADER,
              bold: true,
              widthPct: 30,
            }),
            makeCell(value, { fill: NAVY_ROW, widthPct: 70 }),
          ],
        })
    ),
  });

  const activityHeader = new TableRow({
    tableHeader: true,
    children: [
      makeCell('Project', { fill: LIGHT_BLUE_HEADER, bold: true, widthPct: 20 }),
      makeCell('Task Description', {
        fill: LIGHT_BLUE_HEADER,
        bold: true,
        widthPct: 38,
      }),
      makeCell('Status', { fill: LIGHT_BLUE_HEADER, bold: true, widthPct: 16 }),
      makeCell('Remarks / Blockers', {
        fill: LIGHT_BLUE_HEADER,
        bold: true,
        widthPct: 26,
      }),
    ],
  });

  const activityRows = entry.rows.map(
    (row, idx) =>
      new TableRow({
        children: [
          makeCell(row.project || 'N/a', {
            fill: idx % 2 === 0 ? NAVY_ROW : NAVY_ROW_ALT,
          }),
          makeCell(row.task || 'N/a', {
            fill: idx % 2 === 0 ? NAVY_ROW : NAVY_ROW_ALT,
          }),
          makeCell(row.status, {
            fill: idx % 2 === 0 ? NAVY_ROW : NAVY_ROW_ALT,
          }),
          makeCell(row.remarks || '—', {
            fill: idx % 2 === 0 ? NAVY_ROW : NAVY_ROW_ALT,
          }),
        ],
      })
  );

  const doc = new Document({
    background: { color: NAVY_BG },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children: [
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: 'Daily Activity Report (DAR)',
                bold: true,
                size: 32,
                color: WHITE,
                font: 'Calibri',
              }),
            ],
          }),
          metaTable,
          new Paragraph({
            spacing: { before: 280, after: 120 },
            children: [
              new TextRun({
                text: 'Activities',
                bold: true,
                size: 24,
                color: MUTED_LIGHT,
                font: 'Calibri',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [activityHeader, ...activityRows],
          }),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

async function generateFallbackDtrDocx(
  yearMonth: string,
  entries: DailyEntry[],
  profile: ProfileSettings
): Promise<Blob> {
  const daysCount = getDaysInMonth(yearMonth);
  const totalHours = getCumulativeHoursThroughMonth(entries, yearMonth);
  const entryMap = new Map<number, DailyEntry>();
  for (const e of entries) {
    if (e.date.startsWith(`${yearMonth}-`)) {
      const d = Number(e.date.slice(8, 10));
      if (!Number.isNaN(d)) entryMap.set(d, e);
    }
  }

  const infoRows: Array<[string, string]> = [
    ['NAME', profile.name],
    ['SCHOOL', profile.school],
    ['POSITION', profile.position],
    ['OFFICE', profile.office],
    ['MONTH', formatMonthYear(yearMonth)],
    ['TOTAL HOURS', formatHoursPlain(totalHours)],
  ];

  const infoTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: infoRows.map(
      ([label, val]) =>
        new TableRow({
          children: [
            makeCell(label, {
              fill: LIGHT_BLUE_HEADER,
              bold: true,
              widthPct: 26,
            }),
            makeCell(val, { fill: NAVY_ROW, widthPct: 74 }),
          ],
        })
    ),
  });

  const dtrHeader = new TableRow({
    tableHeader: true,
    children: [
      makeCell('Day', {
        fill: LIGHT_BLUE_HEADER,
        bold: true,
        align: AlignmentType.CENTER,
        widthPct: 16,
      }),
      makeCell('Time In', {
        fill: LIGHT_BLUE_HEADER,
        bold: true,
        align: AlignmentType.CENTER,
        widthPct: 30,
      }),
      makeCell('Time Out', {
        fill: LIGHT_BLUE_HEADER,
        bold: true,
        align: AlignmentType.CENTER,
        widthPct: 30,
      }),
      makeCell('HRS', {
        fill: LIGHT_BLUE_HEADER,
        bold: true,
        align: AlignmentType.CENTER,
        widthPct: 24,
      }),
    ],
  });

  const dayRows: TableRow[] = [];
  for (let day = 1; day <= daysCount; day++) {
    const entry = entryMap.get(day);
    const fill = day % 2 === 1 ? NAVY_ROW : NAVY_ROW_ALT;
    const tIn = entry ? formatTime12h(entry.timeIn) : '';
    const tOut =
      entry && !entry.isIncomplete && entry.timeOut
        ? formatTime12h(entry.timeOut)
        : '';
    const hrs =
      entry && !entry.isIncomplete && entry.timeOut
        ? formatHoursPlain(entry.hoursRendered)
        : '';

    dayRows.push(
      new TableRow({
        children: [
          makeCell(String(day), { fill, align: AlignmentType.CENTER, size: 17 }),
          makeCell(tIn, { fill, align: AlignmentType.CENTER, size: 17 }),
          makeCell(tOut, { fill, align: AlignmentType.CENTER, size: 17 }),
          makeCell(hrs, { fill, align: AlignmentType.CENTER, size: 17 }),
        ],
      })
    );
  }

  const doc = new Document({
    background: { color: NAVY_BG },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 600, bottom: 600, left: 720, right: 720 },
          },
        },
        children: [
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: 'Daily Time Record (DTR)',
                bold: true,
                size: 30,
                color: WHITE,
                font: 'Calibri',
              }),
            ],
          }),
          infoTable,
          new Paragraph({ spacing: { before: 200, after: 80 }, children: [] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [dtrHeader, ...dayRows],
          }),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function generateDarDocx(
  entry: DailyEntry,
  profile: ProfileSettings,
  templateBuffer?: ArrayBuffer
): Promise<GeneratedDocResult> {
  const fileName = getDarFileName(profile.name, entry.date);
  if (templateBuffer) {
    const blob = fillTemplateBuffer(
      templateBuffer,
      buildDarTemplateData(entry, profile)
    );
    return { blob, fileName, usedTemplate: true };
  }
  const blob = await generateFallbackDarDocx(entry, profile);
  return { blob, fileName, usedTemplate: false };
}

export async function generateDtrDocx(
  yearMonth: string,
  entries: DailyEntry[],
  profile: ProfileSettings,
  templateBuffer?: ArrayBuffer
): Promise<GeneratedDocResult> {
  const fileName = getDtrFileName(profile.name, yearMonth);
  if (templateBuffer) {
    const blob = fillTemplateBuffer(
      templateBuffer,
      buildDtrTemplateData(yearMonth, entries, profile)
    );
    return { blob, fileName, usedTemplate: true };
  }
  const blob = await generateFallbackDtrDocx(yearMonth, entries, profile);
  return { blob, fileName, usedTemplate: false };
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function shareDocxFile(
  blob: Blob,
  fileName: string,
  title: string
): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], fileName, { type: DOCX_MIME });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };
  if (
    typeof nav.share === 'function' &&
    (!nav.canShare || nav.canShare({ files: [file] }))
  ) {
    await nav.share({
      title,
      files: [file],
    });
    return 'shared';
  }
  triggerBlobDownload(blob, fileName);
  return 'downloaded';
}

export async function exportAllRecordsZip(
  entries: DailyEntry[],
  profile: ProfileSettings,
  darTemplateBuffer?: ArrayBuffer,
  dtrTemplateBuffer?: ArrayBuffer
): Promise<{ fileName: string; fileCount: number }> {
  const zip = new PizZip();
  let fileCount = 0;

  const sortedEntries = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const months = Array.from(new Set(sortedEntries.map((e) => e.date.slice(0, 7))));

  for (const monthKey of months) {
    const dtr = await generateDtrDocx(
      monthKey,
      sortedEntries,
      profile,
      dtrTemplateBuffer
    );
    const bytes = new Uint8Array(await dtr.blob.arrayBuffer());
    zip.file(`DTR/${dtr.fileName}`, bytes);
    fileCount += 1;
  }

  for (const entry of sortedEntries) {
    const dar = await generateDarDocx(entry, profile, darTemplateBuffer);
    const bytes = new Uint8Array(await dar.blob.arrayBuffer());
    zip.file(`DAR/${dar.fileName}`, bytes);
    fileCount += 1;
  }

  const zipBlob = zip.generate({
    type: 'blob',
    mimeType: 'application/zip',
  }) as Blob;

  const today = new Date();
  const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;
  const lastName = profile.name.trim().split(/\s+/).pop()?.toUpperCase() || 'OJT';
  const fileName = `OJT_All_Records_${lastName}_${stamp}.zip`;
  triggerBlobDownload(zipBlob, fileName);
  return { fileName, fileCount };
}

