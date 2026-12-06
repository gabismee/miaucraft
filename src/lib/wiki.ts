import { plainText } from "./rich-text";

/** `body` counts the letters a reader sees; formatting does not count. */
export const WIKI_LIMITS = { title: 80, category: 40, body: 50000 } as const;

/** How many letters of a wiki text count towards the limit. */
export const wikiLetters = (markup: string) => plainText(markup).trim().length;
