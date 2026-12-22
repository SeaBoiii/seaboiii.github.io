---
layout: novel
Title: "Mirror Sync: Beyond the Glass"
novel: mirror-sync-beyond-the-glass
status: Complete
blurb: >-
  Ten seconds after Door 1402 opens, Korea's untouchable Rank #1 steps out of the spotlight and into the warm studio of Yoon Ji-woo—the illustrator who fell first for Han Do-hyun and then for Han Seo-ra across six quiet months. As their love deepens from midnight Bukchon alleys to the starry bridges of Aurelia Spire, a ruthless Mirinae auditor traces prototype #00-BETA-74 back to Sillim-dong, forcing the Empress of Seoul to fight for both her crown and the woman who knew her heart before the world knew her name.
genre: >-
  korean urban sci-fi, slow-burn romance, futuristic litrpg, identity drama, corporate thriller
tone: >-
  intimate, cinematic, tender, tense, triumphant
setting: >-
  Neo-Seoul 2046, Seongsu-dong, Bukchon, Yeouido, Aurelia Spire, Crimson Eclipse
gallery:
  - url: "/images/mirror-sync-beyond-the-glass-gallery-1.png"
    description: "Chapter 1 — Honey-Yuzu and Graphite: Inside the warm amber glow of Unit 1402, Han Seo-ra and Yoon Ji-woo sit side by side over steaming honey-yuzu tea and the open sketchbook holding six months of quiet portraits."
  - url: "/images/mirror-sync-beyond-the-glass-gallery-2.png"
    description: "Chapter 3 — Incognito in Bukchon: Slipping away from Gangnam's cameras on a rain-slicked autumn night, Seo-ra and Ji-woo share warm street pastries beneath the tiled eaves of a quiet Bukchon hanok lane."
  - url: "/images/mirror-sync-beyond-the-glass-gallery-3.png"
    description: "Chapter 6 — Above the Lantern Bridges: Far above Seoul's paparazzi on a starry carved-stone walkway in Aurelia Spire, Sera and Ji-woo share a breathless first kiss beneath rising golden sky-lanterns."
  - url: "/images/mirror-sync-beyond-the-glass-gallery-4.png"
    description: "Chapter 8 — Frost on the Shattered Sea: Beneath an eclipse-crimson sky, Sera and Kang Tae-seong lead their joint expedition across fractured glacial sea-ice into AETERNA's winter expansion."
  - url: "/images/mirror-sync-beyond-the-glass-gallery-5.png"
    description: "Chapter 11 — Silk and Quiet Thunder: After Mirinae's unmarked summons threatens to expose her past, Ji-woo refuses to let Seo-ra face the storm alone in the amber quiet of Unit 1401."
  - url: "/images/mirror-sync-beyond-the-glass-gallery-6.png"
    description: "Chapter 12 — The Sixty-Eighth Floor Trap: High above Yeouido's river skyline, Han Seo-ra faces icy Mirinae Auditor Seo Jae-min across a gleaming glass table while Director Choi watches from the shadows."
order: 0
---

<ul>
{% assign pathprefix = '/novel/' | append: page.novel | append: '/' %}
{% assign items = site.pages
  | where_exp: 'p', 'p.url contains pathprefix'
  | where_exp: 'p', 'p.name != "index.md"'
  | sort: 'order' %}
{% for ch in items %}
  <li><a href="{{ ch.url | relative_url }}">Chapter {{ ch.order }} — {{ ch.Title | default: ch.title }}</a></li>
{% endfor %}
</ul>
