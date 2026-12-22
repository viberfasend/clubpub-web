// Host name check before the block confirmation. Spec: §5.13; backend §5.10.5

/** The lower-cased host name, or `null` if `input` is not a plain host name. */
export function normalizeDomain(input: string): string | null {
  const domain = input.trim().toLowerCase();
  try {
    return new URL(`https://${domain}`).hostname === domain && domain !== '' ? domain : null;
  } catch {
    return null;
  }
}
