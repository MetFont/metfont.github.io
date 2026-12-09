---
layout: ../../layouts/BlogPostLayout.astro
title: "MetFont Adds News Section and NewsML-G2 Feed"
date: 2026-12-09
description: "MetFont now publishes news posts and emits a static NewsML-G2 feed at /news-data/newsml.xml for ingestion by the Ribose network hub."
authors:
  - MetFont Team
---

The MetFont website now includes a dated news section at [/blog/](/blog/) alongside the symbol browser and font downloads.

Each build of the site emits a static NewsML-G2 feed at [/news-data/newsml.xml](/news-data/newsml.xml) using the `newsmlg2` package, together with per-article packages under `/news-data/articles/`. The Ribose network hub ingests this feed at build time and republishes articles with canonical links pointing back to `https://www.metfont.org/blog/`.

MetFont provides 541 WMO, ICAO, and OGC meteorological symbols as an open-source font, and future updates and release notes will be published here.
