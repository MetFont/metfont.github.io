---
layout: ../../layouts/BlogPostLayout.astro
date: 2026-12-09
authors:
  - MetFont Team
title: "MetFont: the WMO and ICAO meteorological symbols as an open-source font"
description: "MetFont is an open-source color font carrying 541 WMO and ICAO meteorological symbols in the Unicode Private Use Area — curated with the OGC MetOcean Domain Working Group from the WMO and ICAO code specifications, shipped in six formats, and released under CC BY 3.0."
---

Meteorology reports the state of the atmosphere in code figures. A surface
synoptic observation encodes present weather as `ww`, cloud amount as `N`,
cloud types as `CH`, `CL`, and `CM`, wind direction and speed as `dd` and
`ff`, and pressure tendency as `a`. Aviation reports and forecasts carry
their own figures, and significant weather charts mark turbulence, icing,
and storms with standardized pictograms. The figures are a language: a
trained reader of a SYNOP message such as `333 84301` reads an overcast sky
(`N=8`) of stratus (`C=4`) and cumulus (`CL=3`), and a reader of `31512`
reads wind from 315 degrees at twelve knots.

That language fails at the last step of its journey to a reader. The code
figures are numbers in plain text, and the symbols that give them meaning —
the overcast disc, the stratocumulus outline, the drifting-snow pictogram,
the front — exist as graphics in the WMO and ICAO specifications but as
nothing at all on a screen or a printed page that lacks the right glyphs.
Systems that render MetOcean data have therefore resorted to images pasted
into text, private symbol fonts without published provenance, or simply the
bare code figures, which are correct and unreadable. Each resort costs the
same thing twice: the report stops being plain text, and the symbol stops
being traceable to the specification that defines it.

MetFont is an open-source font that closes this gap at the text layer. It
carries 541 WMO and ICAO meteorological symbols as Unicode glyphs in the
Private Use Area, covering the symbol inventory of surface synoptic reports
(SYNOP), aviation routine and special reports (METAR), aerodrome forecasts
(TAF), significant weather charts (SIGWX), and marine weather reporting. The
font is developed by Ribose in collaboration with the OGC MetOcean Domain
Working Group, whose members curate the symbols against the WMO and ICAO
source specifications, and it is released under the Creative Commons
Attribution 3.0 license. Accurate symbols for accurate weather, in one
installable file.

## Where the symbols come from

The symbols are not drawn anew, and that is the point of their authority.
The graphics originate from the WorldWeatherSymbols collection maintained by
the OGC MetOcean DWG, which has published the complete set of WMO weather
symbols as SVG with full metadata since 2013. MetFont consumes that
collection as its upstream source and carries it as a tracked dependency,
so that the relationship between the font and the curated graphics is
visible in the repository rather than implied.

The authoritative definitions behind the graphics are the WMO and ICAO code
specifications, and the MetFont repository documents them per symbol family.
The graphical specifications of most symbol blocks are defined in WMO-No.
485, the Manual on the Global Data-processing and Forecasting System,
Appendix II.4. The significant weather pictograms of international air
navigation are defined under WMO-No. 49, the Technical Regulations volume for
Meteorological Service for International Air Navigation, which carries the
SIGWX requirements. The code tables that assign meaning to the figures are
published in WMO-No. 306, the Manual on Codes — code tables 0500, 0509,
0513, 0515, and 2700 covering the low, middle, and high cloud genera and
total cloud amount — and the WMO publishes the machine-readable form of
those tables through its codes registry at codes.wmo.int. Cloud-type
descriptions follow the WMO International Cloud Atlas. A glyph in MetFont
therefore traces, through the metadata that ships beside it, to a figure
that a WMO or ICAO publication defines.

## Why the Private Use Area

The symbols live in the Unicode Private Use Area, from U+E000 through U+E7FF,
and the choice is a matter of correctness rather than convenience. None of
the WMO symbol inventory is encoded in the Unicode standard: there is no
assigned codepoint for the thunderstorm-with-rain pictogram or for the
warm-front glyph, and a font that borrowed lookalike codepoints from other
blocks would misrepresent characters that already mean something else. The
Private Use Area exists in the Unicode specification for exactly this
situation — a community assigns the codepoints among itself, and text that
carries those codepoints renders correctly wherever the community's font is
present, while systems without the font show the plain figures that were
there before.

Assignment inside the area is structured rather than scattered. The seven
blocks follow the structure of the code tables rather than the order of any
single document. The sky and cloud block carries fifty glyphs for cloud
amount and the low, middle, and high cloud genera. The present weather block
is the largest, at 270 glyphs, covering the `ww` figures and their two-digit
`wawa` extensions together with the `w1w1` past-weather figures; the past
weather block adds twenty more. Twenty glyphs encode state of ground,
fourteen encode pressure tendency and pressure centres, and 107 encode wind
and ocean phenomena — the direction-and-speed arrows of `ddff`, the swell
figures `dw1dw1`, and the ship drift figures. The significant weather block
carries sixty glyphs: the ICAO SIGWX pictograms and the front symbols of
terminal forecasts. Beyond the assigned codepoints, 1,507 remain reserved
for future additions, and the assignment policy is published in the
repository, so that downstream users can rely on codepoints not changing
under them.

A worked example shows the layering across report families. The SYNOP group
`333 64301` reports, among other figures, `E=6` — ice on the ground — and
group `70512` reports `W1=5`, drizzle at the time of observation; group
`3 02012` carries `a=2`, a pressure that rose then became steady. In text
rendered with MetFont, those figures are accompanied by the glyphs the WMO
publishes for exactly those codes. Aviation reports layer a second
vocabulary on the same principle: a TAF group that reads `4000 TSRA`
describes visibility of 4,000 metres in thunderstorms with rain, and the
significant weather block carries the thunderstorm-with-rain symbol that
the forecast can render in place of the bare letters, matching the pictogram
a forecaster would place on a chart. The correspondence runs in one
direction only — glyph to code, never code rewritten — so a document
displayed with MetFont displays the same message it stores.

## A color font in six formats

The symbols are drawn in color, and the font ships the color encodings that
modern text systems understand. Each release package contains six builds:
a plain glyph TrueType build and its WOFF2 form, at 43 and 18 kilobytes
respectively; color builds in the COLRv1 format for both TrueType and
OpenType; a COLRv2 build; and an SVG-table build. COLRv1 and COLRv2 are the
color font formats of the OpenType specification and are rendered natively
by current text stacks, so the pictograms keep their color in documents,
terminals, and browsers without an image pipeline. The font is produced with
the nanoemoji, picosvg, and fonttools toolchain, and its technical constants
are published: 1,024 units per em, ascent 1,045, descent −275.

Provenance travels with the glyphs. Every glyph ships Dublin Core metadata
recording its title, creator, validation status, and upstream revision date,
assembled into a metadata.json that accompanies every distribution. The
cleaning, codepoint assignment, and normalization applied to the upstream
SVGs are implemented in published scripts, so the transformation from the
DWG's curated graphics to the font's glyphs is auditable end to end, and a
glyph whose upstream drawing changes announces its new revision date in the
metadata that ships with the next build.

## The OGC MetOcean Domain Working Group

The symbols are curated by the OGC MetOcean Domain Working Group, the Open
Geospatial Consortium group in which the meteorological and oceanographic
community maintains its interoperability work. The collaboration keeps the
font aligned with the conventions the community itself uses: the DWG has
maintained the upstream WorldWeatherSymbols collection since 2013, publishes
it as complete SVG with metadata per symbol, reviews assignments against the
WMO and ICAO specifications, and the font inherits revisions of the graphics
as the community updates them. The dependency is carried visibly: the
upstream collection is consumed as a tracked source in the MetFont
repository, and every glyph's metadata names the upstream revision it came
from. The working group's charter page is at
https://www.ogc.org/groups/meteorology-oceanography-domain-working-group/ ,
and the MetFont repository links the upstream collection it depends on.

## In documents and pipelines

A font of code-figure symbols earns its place by disappearing into existing
workflows, and MetFont is designed for the places MetOcean text already
appears. In a weather-producing or archiving system, the reports that are
stored as plain text — SYNOP messages, METAR and TAF lines, chart
annotations — remain plain text: the font changes nothing about the data,
and the code figures can continue to move between systems in their
canonical form. Where the text is displayed, the glyphs render in place,
which means a terminal log, a database report viewer, a generated PDF, and
a web dashboard can all carry the same symbols from the same installed
font, without an image conversion step and without a per-system symbol
asset.

The color builds render through the text stack's native color-font
support, so the pictograms keep their WMO appearance wherever COLR-aware
rendering is present, and the plain glyph builds serve the environments
that render single-color text. A pipeline that needs to guarantee exactly
which version rendered can pin the font by release, because every release
is versioned and its digest is published, and the codepoint assignments
are stable across releases by policy. A document produced in 2026 therefore
displays the same symbols, from the same codepoints, when it is reopened a
decade later, which is the property an archived weather record requires of
its typography.

## Getting the font

Releases are published on GitHub as versioned packages; the current release
carries all six format builds in a single archive of about 448 kilobytes,
with the SHA-256 digest recorded in the Fontist formula for verification.
The font is installable in the ways fonts are ordinarily installed: through
the Fontist formula `metfont`, which places the font and records its
provenance and license (SPDX CC-BY-3.0) in the Fontist system; by manual
installation into the user fonts directory on macOS or Windows, documented
step by step on this site; and on the web through `@font-face`, with the
WOFF2 build served from a CDN whose URL can be pinned to an exact version.
The Fontist route carries the practical advantage that an automated
environment can declare the font as a dependency and receive the same
verified bytes on every machine, which is the property that a publication
pipeline needs before it can trust the glyphs it prints.

For inspection rather than installation, this site renders every glyph.
A live search, invoked with the `/` shortcut, finds symbols by code figure,
name, or description; category chips carry the glyph count of each block;
the compare tray collects symbols side by side; and each glyph's detail page
shows its codepoint, its block, and the Dublin Core metadata that traces it
to the upstream collection. A reader who wants to know what `ww=67` looks
like before storing it, or which codepoint a chart's front symbol was
assigned, finds both from the same catalog the font was built from. Release
history is published on the site as data, and the interface follows the
reader's light or dark preference.

## License and roadmap

MetFont is free and open-source software culture applied to a public good:
the symbols describe the weather that belongs to no one, and the font is
licensed under Creative Commons Attribution 3.0, so that reports, dashboards,
papers, and products may render them with attribution to the upstream
curators. The project began in March 2026, published version 1.0.0 within
its first week and version 1.0.1 the day after, and its release history is
published as data on this site rather than reconstructed from a changelog.
The site itself is built with the same publishing stack that the Ribose
network uses, and its glyph catalog is generated from the font's own
metadata, so the browsable catalog and the shipped font cannot disagree.
The reserved 1,507 codepoints are the roadmap: as the WMO and ICAO
specifications grow and as the OGC MetOcean community curates further
symbols, the font assigns them without disturbing the assignments already
in circulation.
