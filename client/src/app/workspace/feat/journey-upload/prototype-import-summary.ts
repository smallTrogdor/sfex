// PROTOTYPE for #81, throwaway. Parses the dropped files a second time, next to the store, to
// find out which summary of an import reads well for 4 and for 400 files.

export type FileStatus = 'used' | 'unused' | 'skipped';

export interface SummaryFile {
  readonly fileName: string;
  readonly size: number;
  readonly root?: string;
  readonly status: FileStatus;
  /** Why the file is unused or skipped. */
  readonly reason?: string;
  readonly spId?: string;
  readonly lengthM?: number;
  readonly servicePoints?: number;
  readonly signals?: number;
  /** Position of the SegmentProfile in the Journey, 1-based. */
  readonly order?: number;
}

/** One SegmentProfileReference of the JourneyProfile, or an uploaded SegmentProfile nobody references. */
export interface SummarySegment {
  readonly spId: string;
  readonly fileName?: string;
  readonly lengthM: number;
  readonly state: 'present' | 'missing' | 'unreferenced';
  readonly servicePoints: number;
  readonly signals: number;
  readonly from?: string;
  readonly to?: string;
}

export interface ImportSummary {
  readonly files: readonly SummaryFile[];
  readonly totalBytes: number;
  readonly used: number;
  readonly unused: number;
  readonly skipped: number;
  readonly counts: { readonly jp: number; readonly sp: number; readonly tc: number };
  readonly train?: {
    readonly company: string;
    readonly number: string;
    readonly date: string;
    readonly version: string;
    readonly fileName: string;
  };
  readonly trainCharacteristics?: { readonly id: string; readonly fileName: string };
  readonly segments: readonly SummarySegment[];
  readonly missing: readonly string[];
  readonly unreferenced: readonly string[];
  readonly lengthKm: number;
  readonly servicePoints: number;
  readonly signals: number;
  readonly from?: string;
  readonly to?: string;
  readonly departure?: string;
  readonly arrival?: string;
}

const ROOTS = ['JourneyProfile', 'SegmentProfile', 'TrainCharacteristics'];

interface Parsed {
  readonly fileName: string;
  readonly size: number;
  readonly xml?: Document;
  readonly root?: string;
  readonly skipReason?: string;
}

export async function summarize(files: readonly File[]): Promise<ImportSummary> {
  const parsed: Parsed[] = await Promise.all(
    files.map(async (file) => {
      if (!/\.xml$/i.test(file.name)) {
        return { fileName: file.name, size: file.size, skipReason: 'Not an XML file' };
      }
      const xml = new DOMParser().parseFromString(await file.text(), 'application/xml');
      if (xml.getElementsByTagName('parsererror').length > 0) {
        return { fileName: file.name, size: file.size, skipReason: 'Not well-formed XML' };
      }
      const root = xml.documentElement.localName;
      if (!ROOTS.includes(root)) {
        return { fileName: file.name, size: file.size, root, skipReason: `Root is ${root}` };
      }
      return { fileName: file.name, size: file.size, xml, root };
    }),
  );

  const jps = parsed.filter((p) => p.root === 'JourneyProfile' && p.xml);
  const tcs = parsed.filter((p) => p.root === 'TrainCharacteristics' && p.xml);
  const sps = parsed.filter((p) => p.root === 'SegmentProfile' && p.xml);
  const jp = jps[0];
  const tc = tcs[0];

  const spById = new Map<string, Parsed>();
  for (const sp of sps) {
    spById.set(sp.xml!.documentElement.getAttribute('SP_ID') ?? sp.fileName, sp);
  }

  const references = jp ? Array.from(jp.xml!.getElementsByTagName('SegmentProfileReference')) : [];
  const referenced = new Set(references.map((r) => r.getAttribute('SP_ID') ?? ''));
  const abbreviations = new Map<string, string>();
  for (const [spId, sp] of spById) {
    for (const tp of Array.from(sp.xml!.getElementsByTagName('TimingPoint'))) {
      abbreviations.set(`${spId}|${tp.getAttribute('TP_ID')}`, tp.getAttribute('TP_abbreviation') ?? '');
    }
  }

  const segments: SummarySegment[] = [];
  const order = new Map<string, number>();
  let departure: string | undefined;
  let arrival: string | undefined;
  const stops: string[] = [];
  references.forEach((reference, index) => {
    const spId = reference.getAttribute('SP_ID') ?? '';
    order.set(spId, index + 1);
    const sp = spById.get(spId);
    const constraints = Array.from(reference.getElementsByTagName('TimingPointConstraints'));
    const names = constraints.map((c) => {
      const tpId = c.getElementsByTagName('TP_ID_Reference')[0]?.getAttribute('TP_ID');
      return abbreviations.get(`${spId}|${tpId}`) || `TP ${tpId}`;
    });
    stops.push(...names);
    for (const c of constraints) {
      const dep = c.getElementsByTagName('StoppingPointDepartureDetails')[0]?.getAttribute('departureTime');
      departure ??= dep ?? undefined;
      arrival = c.getAttribute('TP_latestArrivalTime') ?? dep ?? arrival;
    }
    segments.push({
      spId,
      fileName: sp?.fileName,
      lengthM: sp ? Number(sp.xml!.documentElement.getAttribute('SP_Length') ?? 0) : 0,
      state: sp ? 'present' : 'missing',
      servicePoints: constraints.length,
      signals: sp ? sp.xml!.getElementsByTagName('Signal').length : 0,
      from: names[0],
      to: names.at(-1),
    });
  });
  const unreferenced: string[] = [];
  for (const [spId, sp] of spById) {
    if (jp && !referenced.has(spId)) {
      unreferenced.push(sp.fileName);
      segments.push({
        spId,
        fileName: sp.fileName,
        lengthM: Number(sp.xml!.documentElement.getAttribute('SP_Length') ?? 0),
        state: 'unreferenced',
        servicePoints: 0,
        signals: sp.xml!.getElementsByTagName('Signal').length,
      });
    }
  }
  const segmentBySp = new Map(segments.map((s) => [s.spId, s]));

  const summaryFiles: SummaryFile[] = parsed.map((p) => {
    if (p.skipReason) {
      return { fileName: p.fileName, size: p.size, root: p.root, status: 'skipped', reason: p.skipReason };
    }
    if (p.root === 'JourneyProfile' && p !== jp) {
      return { fileName: p.fileName, size: p.size, root: p.root, status: 'unused', reason: 'A second JourneyProfile' };
    }
    if (p.root === 'TrainCharacteristics' && p !== tc) {
      return { fileName: p.fileName, size: p.size, root: p.root, status: 'unused', reason: 'A second TrainCharacteristics' };
    }
    if (p.root === 'SegmentProfile') {
      const spId = p.xml!.documentElement.getAttribute('SP_ID') ?? '';
      const segment = segmentBySp.get(spId);
      const isUnreferenced = jp && !referenced.has(spId);
      return {
        fileName: p.fileName,
        size: p.size,
        root: p.root,
        status: isUnreferenced ? 'unused' : 'used',
        reason: isUnreferenced ? 'The JourneyProfile does not reference it' : undefined,
        spId,
        lengthM: segment?.lengthM,
        servicePoints: segment?.servicePoints,
        signals: segment?.signals,
        order: order.get(spId),
      };
    }
    return { fileName: p.fileName, size: p.size, root: p.root, status: 'used' };
  });

  const present = segments.filter((s) => s.state === 'present');
  const otn = jp?.xml!.getElementsByTagName('OTN_ID')[0];
  const text = (parent: Element | undefined, tag: string) =>
    parent?.getElementsByTagName(tag)[0]?.textContent ?? '';
  return {
    files: summaryFiles,
    totalBytes: parsed.reduce((sum, p) => sum + p.size, 0),
    used: summaryFiles.filter((f) => f.status === 'used').length,
    unused: summaryFiles.filter((f) => f.status === 'unused').length,
    skipped: summaryFiles.filter((f) => f.status === 'skipped').length,
    counts: { jp: jps.length, sp: sps.length, tc: tcs.length },
    train: jp && {
      company: text(otn, 'teltsi_Company'),
      number: text(otn, 'teltsi_OperationalTrainNumber'),
      date: text(otn, 'teltsi_StartDate'),
      version: jp.xml!.documentElement.getAttribute('JP_Version') ?? '',
      fileName: jp.fileName,
    },
    trainCharacteristics: tc && {
      id: tc.xml!.documentElement.getAttribute('TC_ID') ?? '',
      fileName: tc.fileName,
    },
    segments,
    missing: segments.filter((s) => s.state === 'missing').map((s) => s.spId),
    unreferenced,
    lengthKm: present.reduce((sum, s) => sum + s.lengthM, 0) / 1000,
    servicePoints: stops.length,
    signals: present.reduce((sum, s) => sum + s.signals, 0),
    from: stops[0],
    to: stops.at(-1),
    departure,
    arrival,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatTime(iso?: string): string {
  return iso ? new Date(iso).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) : '';
}
