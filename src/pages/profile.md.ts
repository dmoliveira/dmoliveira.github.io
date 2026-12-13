import { base, cv, groups, linkedin, name, projects, type Card } from '../catalog';

// Plain text from future GitHub API discoveries must stay text in Markdown and HTML.
function escape(text: string) {
  return text.replace(/[&<>"`*_[\]|\\]/g, char => `&#${char.charCodeAt(0)};`);
}

function card(p: Card) {
  const cover = p.image ? `<img src="${base}${p.image}" alt="" width="420"><br><br>` : '';
  const tags = p.tags.map(tag => `<code>${escape(tag)}</code>`).join(' ');
  return `<td width="50%" valign="top">
<a href="${p.url}">${cover}<strong>${escape(p.title)} ↗</strong></a><br>
${escape(p.description)}<br><br>${tags}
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
  return new Response(`<!-- Generated from dmoliveira.github.io/projects.yml -->
# ${name}

**Senior Engineering Manager / Principal AI** · Melbourne, Australia

I build AI agents, search and recommendation systems. My work spans production ML at REA Group and SEEK, open-source tools and applied research.

**[Project library ↗](${base}/)** &nbsp; · &nbsp; [CV](${cv}) &nbsp; · &nbsp; [LinkedIn](${linkedin})

## Selected work

<table>
${rows.join('\n')}
</table>

**[Search all ${projects.length} projects →](${base}/?collection=all)** &nbsp; · &nbsp; [Computer vision](${base}/?category=computer-vision) &nbsp; · &nbsp; [Research & guides](${base}/?category=research)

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
