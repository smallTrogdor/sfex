/** The SFERA version that Sfera Explorer follows. Lint validates against its XSD. */
export const SFERA_VERSION = '4.00';

const FOLLOWED_MAJOR = SFERA_VERSION.split('.')[0];

/** Two SFERA versions are compatible when their major numbers match. See SFERA version in the glossary. */
export function isCompatibleSferaVersion(version: string): boolean {
  const match = /^(\d+)\.\d+$/.exec(version);
  return match?.[1] === FOLLOWED_MAJOR;
}
