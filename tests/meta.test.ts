import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import llmsTxt from '../public/llms.txt?raw';
import robotsTxt from '../public/robots.txt?raw';
import sitemapXml from '../public/sitemap.xml?raw';

describe('Open Graph, SEO, and GEO metadata', () => {
  it('declares absolute HTTPS Open Graph and Twitter Card tags with 1200x630 og-image.png', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(indexHtml, 'text/html');

    const getMeta = (attr: 'property' | 'name', key: string) =>
      doc.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content');

    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://bilik.atnan.my.id/',
    );
    expect(getMeta('name', 'robots')).toContain('index, follow');
    expect(getMeta('property', 'og:type')).toBe('website');
    expect(getMeta('property', 'og:site_name')).toBe('Bilik');
    expect(getMeta('property', 'og:locale')).toBe('id_ID');
    expect(getMeta('property', 'og:url')).toBe('https://bilik.atnan.my.id/');
    expect(getMeta('property', 'og:title')).toBe('Bilik: Photobooth 4R di Browser');
    expect(getMeta('property', 'og:description')).toContain('300 DPI');
    expect(getMeta('property', 'og:image')).toBe('https://bilik.atnan.my.id/og-image.png');
    expect(getMeta('property', 'og:image:type')).toBe('image/png');
    expect(getMeta('property', 'og:image:width')).toBe('1200');
    expect(getMeta('property', 'og:image:height')).toBe('630');
    expect(getMeta('property', 'og:image:alt')).toBeTruthy();

    expect(getMeta('name', 'twitter:card')).toBe('summary_large_image');
    expect(getMeta('name', 'twitter:title')).toBe('Bilik: Photobooth 4R di Browser');
    expect(getMeta('name', 'twitter:image')).toBe('https://bilik.atnan.my.id/og-image.png');
    expect(indexHtml).not.toContain('—');
  });

  it('embeds valid JSON-LD WebSite, WebApplication, and FAQPage structured data plus GEO/SEO discovery files', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(indexHtml, 'text/html');
    const script = doc.querySelector('script[type="application/ld+json"]')?.textContent ?? '';
    const json = JSON.parse(script) as { '@graph': Array<{ '@type': string }> };
    const types = json['@graph'].map((node) => node['@type']);

    expect(types).toContain('WebSite');
    expect(types).toContain('WebApplication');
    expect(types).toContain('FAQPage');

    expect(robotsTxt).toContain('Sitemap: https://bilik.atnan.my.id/sitemap.xml');
    expect(sitemapXml).toContain('<loc>https://bilik.atnan.my.id/</loc>');
    expect(llmsTxt).toContain('https://bilik.atnan.my.id/');
    expect(llmsTxt).toContain('300 DPI');
  });
});
