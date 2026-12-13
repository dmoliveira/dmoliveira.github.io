import { base, cv, github, groups, name, projects } from '../catalog';

export function GET() {
  const sections = groups.map(([key, info]) => {
    const list = projects.filter(p => p.category === key)
      .map(p => `- [${p.title}](${base}${p.detail}): ${p.summary.replaceAll('\n', ' ')}`);
    const prefix = info.collection === 'experiments' ? 'Experiments: ' : '';
    return `## ${prefix}${info.title}\n\n${list.join('\n')}`;
  });
  return new Response(`# ${name} · Project library

> AI engineering, computer vision, developer tools and applied research by ${name}, based in Melbourne, Australia. Experiments include browser games and learning projects.

## About

- [Project library](${base}/): Search projects and preview live sites.
- [CV and engineering case studies](${cv})
- [GitHub](${github})

${sections.join('\n\n')}
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
