import sharp from 'sharp';
import { projects } from '../../catalog';

export function getStaticPaths() {
  return projects.filter(p => p.image).map(p => ({
    params: { repo: p.repo }, props: { image: p.image },
  }));
}

// Social link unfurlers don't all decode WebP. Only generate JPEGs for them.
export async function GET({ props }: { props: { image: string } }) {
  const image = await sharp(`public${props.image}`).resize(1200, 630).jpeg({ quality: 85 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
}
