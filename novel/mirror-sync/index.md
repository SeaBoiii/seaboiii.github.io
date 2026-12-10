---
layout: novel
Title: Mirror Sync
novel: mirror-sync
status: Complete
blurb: >-
  In 2046 Seoul, a broke convenience-store shut-in buys a glitched full-dive VR cube that unlocks a forbidden character creator—letting him craft a breathtaking female avatar named Sera and rise to Rank #1 in a world where top players rule society. Neither he nor the city knows the defective pod is quietly rewriting his real body to match hers—or that the gentle illustrator next door has been watching every step of his transformation.
genre: >-
  futuristic litrpg, korean webnovel, identity transformation, urban sci-fi, slice-of-life romance
tone: >-
  cinematic, atmospheric, intimate, triumphant, tender
setting: >-
  Neo-Seoul 2046, Sillim-dong, Seongsu-dong, Cheongdam-dong, AETERNA virtual world
gallery:
  - url: "/images/mirror-sync-gallery-1.png"
    description: "Before and after the mirror: Han Do-hyun in his cramped, rain-streaked Sillim-dong studio beside the luminous vertical prism seam, mirrored by the poised, radiant woman he becomes—Han Seo-ra, known across Seoul and AETERNA as Sera."
  - url: "/images/mirror-sync-gallery-2.png"
    description: "Chapter 2 — Checksum Error #00-BETA: Inside the starlit wireframe void of his glitched SYNC-CUBE, Han Do-hyun reaches toward a levitating crystal mirror where his handcrafted avatar, Sera, raises her slender hand to meet his through the glowing glass."
  - url: "/images/mirror-sync-gallery-3.png"
    description: "Chapter 5 — The Weeping Stag: In the lantern-lit mist of Cheongsong Vale's ruined pine shrine, Sera lunges with her Moonsteel Rapier in a sweeping crescent of silver-cyan sword-light against the colossal spectral tutorial boss."
  - url: "/images/mirror-sync-gallery-4.png"
    description: "Chapter 7 — Unit 1401: Newly moved into his sunlit Seongsu-dong residence after his first cash-out, a rested and neatly dressed Do-hyun offers traditional move-in rice cakes to his warm next-door neighbor, freelance illustrator Yoon Ji-woo."
  - url: "/images/mirror-sync-gallery-5.png"
    description: "Chapter 9 — Lanterns of the Velvet Suite: After claiming the Rank #1 throne, Sera sits before a gilded mirror in an amber-lit sanctuary suite overlooking starry Aurelia Spire, touching her cheek in hushed wonder at how impossibly real her female body feels."
  - url: "/images/mirror-sync-gallery-6.png"
    description: "Chapter 15 — Rain on the Sky-Terrace: Sheltered beneath the glass rooftop pergola as summer rain blurs the Neo-Seoul skyline, a noticeably softening, mid-transition Do-hyun shares warm barley tea with Ji-woo while her quiet affection deepens."
  - url: "/images/mirror-sync-gallery-7.png"
    description: "Chapter 18 — Glass Street, Cheongdam: Fully reborn as Han Seo-ra, she walks effortlessly down a sunlit Cheongdam boulevard in quiet luxury as stunned passersby look between her face and the towering Rank #1 hologram of Sera overhead."
  - url: "/images/mirror-sync-gallery-8.png"
    description: "Chapter 20 — Door 1402: Returning from Seoul's spotlight to the quiet evening hush of Floor 14, Seo-ra pauses outside her door as Yoon Ji-woo greets her with warm honey-yuzu tea, a sketchbook full of quiet portraits, and a knowing smile."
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
