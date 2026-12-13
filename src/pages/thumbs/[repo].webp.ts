import sharp from 'sharp';
import { projects } from '../../catalog';

export function getStaticPaths() {
  return projects.filter(p => p.illustrated).map(p => ({
    params: { repo: p.repo }, props: { image: p.image },
  }));
}

export async function GET({ props }: { props: { image: string } }) {
  const thumb = await sharp(`public${props.image}`).resize(480).webp({ quality: 83, smartSubsample: true }).toBuffer();
  return new Response(new Uint8Array(thumb), { headers: { 'Content-Type': 'image/webp' } });
}
