/**
 * Hope & Wonder: the feeds read, and how much of an item may be shown.
 * `mode`: 'summary' = headline, a short description and a link (the source's own words,
 * under its open licence); 'headline' = headline and link only.
 * Reuse was read from each source's own pages on 2026-12-06 (see docs/product/HOPE_AND_WONDER_V1.md).
 */
export const SOURCES = [
  { id: 'nasa', name: 'NASA', url: 'https://www.nasa.gov/feed/', tier: 1, mode: 'summary', paged: true, kind: 'agency', licence: 'Not subject to copyright (NASA media guidelines)' },
  { id: 'nasascience', name: 'NASA Science', url: 'https://science.nasa.gov/feed/', tier: 1, mode: 'summary', paged: true, kind: 'agency', licence: 'Not subject to copyright (NASA media guidelines)' },
  { id: 'esawebb', name: 'ESA/Webb', url: 'https://esawebb.org/news/feed/', tier: 1, mode: 'summary', kind: 'agency', licence: 'CC BY 4.0' },
  { id: 'esahubble', name: 'ESA/Hubble', url: 'https://esahubble.org/news/feed/', tier: 1, mode: 'summary', kind: 'agency', licence: 'CC BY 4.0' },
  { id: 'noirlab', name: 'NOIRLab', url: 'https://noirlab.edu/public/news/feed/', tier: 1, mode: 'summary', kind: 'agency', licence: 'CC BY 4.0' },
  { id: 'eso', name: 'ESO', url: 'https://www.eso.org/public/news/feed/', tier: 1, mode: 'summary', kind: 'agency', licence: 'CC BY 4.0' },
  { id: 'mongabay', name: 'Mongabay', url: 'https://news.mongabay.com/feed/', tier: 2, mode: 'headline', kind: 'news', licence: 'Creative Commons (stated on the article page)' },
];
