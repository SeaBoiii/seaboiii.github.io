---
layout: novel
Title: "The Things We Built Between Us"
novel: the-things-we-built-between-us
status: Complete
blurb: >-
  As their wedding on 21 August 2027 draws closer, Aleem struggles to put into words what Nurul truly means to him. An engineer accustomed to solving problems, he turns to the language he knows best—building websites, planning adventures, and carefully designing their future together.
  
  Through late-night conversations, rainy drives, playful disagreements, quiet reconciliations, and dreams of a shared home, Aleem discovers that love is not measured by grand gestures or perfectly executed plans. It is found in the ordinary moments, the courage to be vulnerable, and the quiet decision to keep choosing one another.
  
  An intimate, heartfelt dedication to Nurul, The Things We Built Between Us explores the beauty of growing together, the imperfections of commitment, and the extraordinary privilege of sharing an ordinary life with someone you love.
cover: "/images/the-things-we-built-between-us-cover.png"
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
