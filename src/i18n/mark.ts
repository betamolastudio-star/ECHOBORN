/**
 * Marks a string for translation without translating it (gettext's N_). Used inside the
 * simulation, which stays language-agnostic: the UI translates the text when it shows it.
 */
export const N = (src: string): string => src;
