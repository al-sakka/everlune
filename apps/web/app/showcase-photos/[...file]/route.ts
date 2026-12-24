import { serveSitePhoto } from '@/lib/server/site-photos';

/** Site photos (and the homepage phone's video) at /showcase-photos/…, served from Cloudflare KV (lib/server/site-photos.ts). */
export async function GET(request: Request, { params }: { params: Promise<{ file: string[] }> }) {
  return serveSitePhoto(['showcase-photos', ...(await params).file], request);
}
