export const CODE_LENGTH = 6;

/** The digits of a code as people type or paste it: spaces, dashes and Arabic numerals too. */
export const codeDigits = (text: string): string =>
  text
    .slice(0, 40)
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');
