/** Format version to write. The decoder accepts all eight versions. */
export type FormatVersion = "1.0" | "1.1" | "1.2" | "1.3" | "1.4" | "1.5" | "1.6" | "1.7";
export type LegacyFormat = Exclude<FormatVersion, "1.5" | "1.6" | "1.7">;
export type EncodeProfile = "compact" | "readable";
export interface EncodeOptions {
  /** "1.7" (default) adds inline framing, ISO packing, a dictionary and majority-only defaults. "1.6" adds column constants, sequences, templates, defaults, nullable and sparse nested flattening. "1.5" adds child tables. "1.4" adds break rows and column labels. "1.3" adds sparse columns. "1.2" adds paths. "1.1" uses named cells. "1.0" uses empty cells. */
  format?: FormatVersion;
  /** Select by intent instead of pinning a format. Defaults to compact. */
  profile?: EncodeProfile;
}
const PROFILES: readonly unknown[] = ["compact", "readable"] satisfies EncodeProfile[];
const FORMATS: readonly unknown[] = ["1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"] satisfies FormatVersion[];

export function targetFormat(options: EncodeOptions): FormatVersion {
  const given: unknown = options;
  if (typeof given !== "object" || given === null || Array.isArray(given)) throw new TypeError("Expected an options object.");
  const { format, profile } = options;
  if (format !== undefined && profile !== undefined) throw new TypeError("Pass either format or profile, not both.");
  if (profile !== undefined && !PROFILES.includes(profile)) throw new TypeError('profile must be "compact" or "readable".');
  if (format !== undefined && !FORMATS.includes(format)) throw new TypeError('format must be "1.0", "1.1", "1.2", "1.3", "1.4", "1.5", "1.6" or "1.7".');
  return format ?? (profile === "readable" ? "1.5" : "1.7");
}
