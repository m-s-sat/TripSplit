import type { MetadataRoute } from 'next';
import { SITE_URL, robotsFile } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return robotsFile(SITE_URL);
}
