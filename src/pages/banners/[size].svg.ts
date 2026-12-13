import { banners } from '../../banners';

export function getStaticPaths() {
  return Object.keys(banners).map(size => ({ params: { size } }));
}

export function GET({ params }: { params: { size: keyof typeof banners } }) {
  return new Response(banners[params.size], { headers: { 'Content-Type': 'image/svg+xml' } });
}
