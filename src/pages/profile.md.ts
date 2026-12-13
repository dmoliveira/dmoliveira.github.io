import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { base, cv, groups, linkedin, name, projects, type Card } from '../catalog';
import { banners } from '../banners';

// Plain text from future GitHub API discoveries must stay text in Markdown and HTML.
function escape(text: string) {
  return text.replace(/[&<>"`*_[\]|\\]/g, char => `&#${char.charCodeAt(0)};`);
}

// GitHub proxies README images. Change the URL only when the illustration changes.
function image(path: string, content: string | Buffer = readFileSync(`public${path}`)) {
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
  return `${base}${path}?v=${hash}`;
}

function card(p: Card) {
  const cover = p.image ? `<img src="${image(p.image)}" alt="" width="440"><br><br>` : '';
  const tags = p.tags.map(tag => `<a href="${base}/?collection=all&amp;tag=${encodeURIComponent(tag)}"><code>${escape(tag)}</code></a>`).join(' ');
  return `<td width="50%" valign="top">
<a href="${p.url}">${cover}<strong>${escape(p.title)} ↗</strong></a><br>
${escape(p.description)}<br><br>${tags}<br><a href="${base}/?view=3d&amp;book=${p.repo}&amp;page=overview">Read in 3D</a> · <a href="${base}${p.detail}">Details</a>
</td>`;
}

function directory(collection: string) {
  return groups.filter(([, info]) => info.collection === collection).map(([key, info]) => {
    const links = projects.filter(p => p.category === key)
      .map(p => `[${escape(p.title)}](${p.url})${p.live ? '' : ' (GitHub)'}`).join(' · ');
    return `**[${info.title}](${base}/?collection=${collection}&category=${key})**<br>\n${links}`;
  }).join('\n\n');
}

export function GET() {
  const featured = projects.filter(p => p.featured);
  const rows = [];
  for (let i = 0; i < featured.length; i += 2) {
    rows.push(`<tr>\n${featured.slice(i, i + 2).map(card).join('\n')}\n</tr>`);
  }
  const work = projects.filter(p => p.collection === 'professional').length;
  // GFM splits a multi-line picture into disconnected HTML blocks.
  const banner = [
    `<a href="${base}/"><picture>`,
    `<source media="(max-width: 620px) and (prefers-reduced-motion: no-preference)" srcset="${image('/banners/mobile.svg', banners.mobile)}">`,
    `<source media="(max-width: 620px)" srcset="${image('/profile-mobile.webp')}">`,
    `<source media="(prefers-reduced-motion: no-preference)" srcset="${image('/banners/desktop.svg', banners.desktop)}">`,
    `<img src="${image('/profile.webp')}" width="100%" alt="${name} — Melbourne, Australia. Open my project library.">`,
    '</picture></a>',
  ].join('');
  return new Response(`<!-- Generated from dmoliveira.github.io/projects.yml -->
${banner}

**Engineering leadership & applied AI** · 10+ years in machine learning

I set technical direction, mentor engineers and lead teams that take AI systems from research to production. My work spans personalised search, recommender systems, computer vision and AI agents.

**[Browse in 3D →](${base}/?view=3d)** &nbsp; · &nbsp; [All ${projects.length} projects](${base}/?collection=all) &nbsp; · &nbsp; [CV](${cv}) &nbsp; · &nbsp; [Research & talks](${cv}#recognition) &nbsp; · &nbsp; [LinkedIn](${linkedin})

## Selected work

<table>
${rows.join('\n')}
</table>

**[Professional work](${base}/)** &nbsp; · &nbsp; [Computer vision](${base}/?category=computer-vision) &nbsp; · &nbsp; [Research & guides](${base}/?category=research) &nbsp; · &nbsp; [Experiments](${base}/?collection=experiments)

<details>
<summary><strong>Professional work (${work})</strong></summary>

${directory('professional')}

</details>

<details>
<summary><strong>Experiments (${projects.length - work})</strong> · Games, learning and personal projects</summary>

[Open the experiments gallery →](${base}/?collection=experiments)

${directory('experiments')}

</details>
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
