/** `fraction` (0…1) as a CSS percentage with one decimal. */
export const percent = (fraction: number): string => `${Math.round(fraction * 1000) / 10}%`;
