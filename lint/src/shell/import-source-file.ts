import { readSourceFile } from '../engine';
import { importParts, type SourceFile, type SourceFileImport } from '../model';

/**
 * Turns one Source file into what import makes of it (ADR 0007). A bare Journey file yields
 * itself. A `SFERA_G2B_ReplyMessage` yields each JourneyProfile, SegmentProfile,
 * TrainCharacteristics and RelatedTrainInformation of its `G2B_ReplyPayload` and drops the rest.
 * A `SFERA_G2B_EventMessage` yields its `G2B_EventPayload`. A JourneyProfile with `JP_Status`
 * Invalid or Unavailable and a SegmentProfile with `SP_Status` Invalid become Skipped Journey
 * files. A reply that reports an error, a file with another root and a file that is not XML yield
 * nothing.
 *
 * The function is asynchronous for the same reason as `lint`. The promise rejects when the engine
 * fails in a way other than a parse error.
 */
export async function importSourceFile(sourceFile: SourceFile): Promise<SourceFileImport> {
  return importParts(sourceFile, readSourceFile(sourceFile.content));
}
