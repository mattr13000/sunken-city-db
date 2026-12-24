# Developer log

Newest first. Include the ticket ID and title, What, Why and Next.

## SCDB-36 (Steady loading and class colours on hero pages)

- What: Give the page its final shape before the script runs, keep the tiles in view after a link to an ability, and restore the class colour of the hero name.
- Why: The page showed every panel then collapsed, and search links hid the ability tiles.
- Next: None.

## SCDB-36 (Hero page with specialization and ability tiles)

- What: Add specialization and ability tiles, rank-one ability details and a compact stats table to hero pages.
- Why: Players can see which abilities and talents their specialization can use and share links to specific entries.
- Next: None.

## SCDB-35 (Complete the Priest Inner Faith variants)

- What: Extract Apotheosis and Shadow Form from the Priest specialization trigger and list each Inner Faith variant in its own specialization.
- Why: The Priest specialization effects omit the Inner Faith swap, so Holy and Shadow were missing their variants.
- Next: None.

## SCDB-35 (Specialization icons, missing abilities, mana and cooldown in the class data)

- What: Extract active specialization icons, append 22 class abilities, and record rank one mana costs and cooldowns.
- Why: Class pages and search need the complete ability list, and the next hero page layout needs the icon and cost data.
- Next: None.

## SCDB-34 (Space the shop filter labels)

- What: Leave a gap between the Type and Sort labels and their lists.
- Why: The labels touched the lists they name.
- Next: None.

## SCDB-34 (Shop items in the reference table layout)

- What: Show all shop effects, prices and recipe links in one reference table, with a Type filter and sorting within each section.
- Why: Let players compare shop items and follow recipes directly from the list.
- Next: None.

## SCDB-33 (Find drops and rewards from search and home)

- What: Add all equipment drops and quest rewards to name search and link the full list from the home Items panel.
- Why: Let players open a known item directly or browse the full list from home.
- Next: None.

## SCDB-32 (Restore the drops page title separator)

- What: Restore the en dash in the drops page title.
- Why: Match other page titles in browser tabs and search previews.
- Next: None.

## SCDB-32 (Drops and rewards page with type, class and stat filters)

- What: List all 296 drops and quest rewards with their effects and sources in one filterable table.
- Why: Help players find equipment and see how to get it.
- Next: None.

## SCDB-31 (Extract legendaries, epic drops and quest rewards from the map)

- What: Extract 296 equipment drops and quest rewards with their icons, stats, effects and sources.
- Why: Supply the equipment data for future reference pages.
- Next: Display the equipment on the site.

## SCDB-29 (Link the GitHub repository and the Hive Workshop map page in the footer)

- What: Added the Hive Workshop map link and an icon with the GitHub link to the shared footer.
- Why: Players can open the map page or browse the site's source from any page.
- Next: None.

## SCDB-28 (Corrections after the review)

- What: Set the values apart from the effect text, name the key for screen readers, and check that entries without details have no empty line.
- Why: Values touched the effect on phones, and the key lost its label with its column.
- Next: None.

## SCDB-28 (Merge talent pages and move key and type under ability names)

- What: Show one Talents section per hero, with key and type below ability names and values below effects.
- Why: Players can scan talents in one list and read effects in a wider column.
- Next: None.

## SCDB-30 (Site favicon)

- What: Show a gold temple sinking into the water as the icon of every page.
- Why: Players can spot the site among their tabs and bookmarks.
- Next: None.

## SCDB-27 (One glyph order across the site)

- What: List Offensive glyphs first on the glyph page, like the sidebar and the home page.
- Why: The same glyphs were in two different orders side by side.
- Next: None.

## SCDB-27 (Closer paragraphs in glyph effects)

- What: Split long glyph effects into paragraphs like the hero pages, and remove the tooltip option only the old board used.
- Why: Hellfire and Class Mastery showed empty lines.
- Next: Review the hero and glyph pages with the user.

## SCDB-27 (Glyph page as one table with filters)

- What: List all glyph effects in a grouped table with type and text filters.
- Why: Let players read, search and share glyph effects directly.
- Next: None.

## SCDB-25 (No outdated entry count)

- What: Empty the announced entry count when Back, Forward or a link changes the filters.
- Why: Screen reader users could still read the count of the previous table.
- Next: Reuse the table and filters on the glyph page (SCDB-27).

## SCDB-25 (Fix hero table filter review findings)

- What: Keep filtered results below the sticky bar, restore filters on browser navigation, fit whole labels on phones, and improve unavailable talent contrast, result announcements and Reset focus.
- Why: Players can keep filtering while scrolled, share a working address, and use the bar on narrow screens or with a keyboard.
- Next: Reuse the reviewed controls on the glyph page in SCDB-27.

## SCDB-25 (Spec, section and text filters on the hero table)

- What: Add shareable specialization, section and text filters to each hero table. Show talent requirements and reveal rows linked from search.
- Why: Players can focus on one build and share the same view.
- Next: Reuse the filter bar on the glyph page in SCDB-27.

## SCDB-24 (Whole names on phones)

- What: Use the compact hero header up to 420 px, and a narrower type column on the smallest phones.
- Why: "Necromancer" and "Bloodthirst" were cut in the middle of the word.
- Next: Add the filters above the table (SCDB-25).

## SCDB-24 (Fix hero table and home filter review findings)

- What: Restore the home filter styling, show missing armor and fallback icons, and refine table values, section bands, and narrow layouts.
- Why: The hero table should preserve the map text and support hiding whole sections when filtering is added.
- Next: Add hero table filters in SCDB-25.

## SCDB-24 (Rebuild the hero page as one table)

- What: Show abilities, specializations, and both talent pages in a responsive table below the framed hero portrait and stats.
- Why: Players can read effects and follow search links directly to the relevant row.
- Next: Add hero table filters in SCDB-25.

## SCDB-23 (Corrections after the review)

- What: Keep Lava Spawn and Blazing Strikes available to every specialization, and test the owners of every swapped ability.
- Why: Both talents still work without the ability they name.
- Next: Render the groups on the hero pages (SCDB-24).

## SCDB-23 (Group abilities by specialization)

- What: Derive common and specialization abilities, replacement notes, and talent requirements from each hero's records.
- Why: The hero page can show each specialization's abilities with its Mastery and flag talents that need a missing ability.
- Next: Render the groups in SCDB-24 and use them for filtering in SCDB-25.

## SCDB-26 (Extract the missing hero abilities)

- What: Extract ten abilities named in specialization replacement effects and include them on hero pages and in search.
- Why: Players can look up both abilities in each specialization swap.
- Next: None.

## SCDB-2 (Search corrections after the review)

- What: Find names whatever their punctuation, list classes first, keep the list readable on tablets, mark the opened specialization and close the phone menu after a choice.
- Why: "shadow word pain" found nothing, and result names were unreadable between 721 and 900 px.
- Next: Review the search with the user.

## SCDB-2 (Search across talents, specializations and abilities)

- What: Add a shared name search for classes, specializations, talents, abilities, items and glyphs.
- Why: Let players open the exact database entry from the home or sidebar.
- Next: Review the search with the user.

## SCDB-22 (Rebuild the home page)

- What: Add a filterable class grid, item category links with counts and glyph shortcuts by type.
- Why: Let players reach a specific class, item category or glyph directly from the home page.
- Next: Review the home on desktop and phone, then add search in SCDB-2.

## SCDB-12 (Sitemap, canonical URLs and breadcrumbs)

- What: Publish a sitemap, canonical URLs and structured breadcrumbs, and check them in the deployment build.
- Why: Give search engines one address per page, including filtered views of items.
- Next: Run the Rich Results Test after release.

## SCDB-20 (Keep lightened class colours saturated)

- What: Lighten the eight dark class colours by HSL lightness instead of mixing them with white, and pin them in the tests.
- Why: Mixing with white turned Berserker grey and almost equal to Tinker.
- Next: Review the class colours in the browser with the user.

## SCDB-20 (Readable class colours on dark surfaces)

- What: Adjust class name colours for 4.5 to 1 contrast on cards, sidebar rows, class headings and the Mastery table.
- Why: Make dark class names easier to read while preserving their hue and original marker colours.
- Next: Review the colour changes in the browser with the user.

## SCDB-21 (Colours and depth across the site)

- What: Add square, bordered panels, alternating rows, gold title bars and visible control states across the database.
- Why: Make dense game data easier to scan in the classic fan database style selected for the site.
- Next: Review the desktop and phone screenshots with the user.

## SCDB-11 (Name Warcraft III in titles, descriptions and page text)

- What: Give every page distinct search metadata and identify Sunken City as a Warcraft III custom map on the home page and in the footer.
- Why: Help players recognize the database when searching for the map.
- Next: None.

## SCDB-10 (Prepare GitHub Pages deployment)

- What: Build under the repository path and check links, assets and version before publishing from main.
- Why: Keep navigation and hero media working under the GitHub Pages project URL.
- Next: Verify the first deployment on GitHub Pages.

## SCDB-9 (Batch render approved hero previews)

- What: Render embedded heroes offline and show a loop only when the matching still exists. Label the Exosuit and Ice Shaman variants.
- Why: Let visitors see heroes move without downloading a 3D engine.
- Next: Review all 20 previews and obtain the missing Siren model.

## SCDB-8 (Preview the Druid idle loop on the class page)

- What: Add a transparent Druid loop, pause control and reduced-motion still.
- Why: Check the framing and file size before batch rendering.
- Next: Apply the approved framing to the remaining embedded heroes.

## SCDB-7 (Base-game icons from the local Warcraft III install)

- What: the extractor reads the icons the map does not embed from the local Warcraft III installation (minimal CASC reader, classic look), including objects that keep their base icon; 60 icons added, 8 Tidewarrior icons stay missing because the game lacks them too.
- Why: the user saw letters in place of native WC3 icons.
- Next: user review of the icons on the site.

## SCDB-6 (Items page with combinable filters)

- What: /items/ lists the 169 shop items; 28 category chips combine as "All selected" (game default) or "Any selected", with text search, sort and the filter kept in the URL; each item opens its tooltip, "Built from" and "Used in".
- Why: the user asked for the in-game combinable item filters on the site.
- Next: user review of the page; SCDB-2 search.

## SCDB-5 (Glyph pages)

- What: /glyphs/ shows the 32 glyphs on one board per type with the detail panel; sidebar glyphs link to their detail.
- Why: glyphs are one of the three browse sections of the validated mockup.
- Next: user review.

## SCDB-1 (Art direction for the site)

- What: the validated mockup is in the site: dark game-UI tokens, foldable sidebar (Classes, Glyphs, Items), talent and ability boards with a detail panel, Page 1/2 and Talents/Abilities tabs, specializations with Mastery always visible, "Browse" menu on phones.
- Why: the user chose variant 4's look with variant 9's side navigation and validated the mockup.
- Next: adjust details with the user as pages get used.

## SCDB-4 (Extract glyphs and shop items)

- What: the extractor writes glyphs.json (32), items.json (28 categories, 169 items, 103 recipes) and one WebP per icon in public/icons/ instead of an atlas; ability tooltips lose the empty runtime "Cooldown:" line.
- Why: glyph and item pages need the data; one atlas for every page would weigh about 1 MB.
- Next: SCDB-1, SCDB-5 and SCDB-6 use the data.
