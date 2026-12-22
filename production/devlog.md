# Developer log

Newest first. Include the ticket ID and title, What, Why and Next.

## SCDB-4 (Extract glyphs and shop items)

- What: the extractor writes glyphs.json (32), items.json (28 categories, 169 items, 103 recipes) and one WebP per icon in public/icons/ instead of an atlas; ability tooltips lose the empty runtime "Cooldown:" line.
- Why: glyph and item pages need the data; one atlas for every page would weigh about 1 MB.
- Next: SCDB-1, SCDB-5 and SCDB-6 use the data.
