import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import pkgJson from '../package.json';
import llmsTxt from '../public/llms.txt?raw';
import manifestRaw from '../public/manifest.webmanifest?raw';
import robotsTxt from '../public/robots.txt?raw';
import sitemapXml from '../public/sitemap.xml?raw';
import swJs from '../public/sw.js?raw';
import { TEMPLATES } from '../src/templates';

describe('Open Graph, SEO, GEO, and PWA metadata', () => {
  it('declares absolute HTTPS Open Graph, Twitter Card, and PWA manifest tags', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(indexHtml, 'text/html');

    const getMeta = (attr: 'property' | 'name', key: string) =>
      doc.querySelector(`meta[${attr}="${key}"]`)?.getAttribute('content');

    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://bilik.atnan.my.id/',
    );
    expect(doc.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(
      '/manifest.webmanifest',
    );
    expect(doc.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')).toBe(
      '/icon-192.png',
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
    expect(getMeta('property', 'og:image:alt')).toContain('Polka Klasik');

    expect(getMeta('name', 'twitter:card')).toBe('summary_large_image');
    expect(getMeta('name', 'twitter:title')).toBe('Bilik: Photobooth 4R di Browser');
    expect(getMeta('name', 'twitter:image')).toBe('https://bilik.atnan.my.id/og-image.png');
    expect(indexHtml).not.toContain('—');
  });

  it('keeps JSON-LD featureList synced with all 16 active templates and ships valid PWA assets', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(indexHtml, 'text/html');
    const script = doc.querySelector('script[type="application/ld+json"]')?.textContent ?? '';
    const json = JSON.parse(script) as {
      '@graph': Array<{ '@type': string; featureList?: string[] }>;
    };
    const types = json['@graph'].map((node) => node['@type']);

    expect(types).toContain('WebSite');
    expect(types).toContain('WebApplication');
    expect(types).toContain('FAQPage');

    const webApp = json['@graph'].find((n) => n['@type'] === 'WebApplication');
    const featureBlob = (webApp?.featureList ?? []).join(' ');
    for (const tpl of TEMPLATES) {
      expect(featureBlob, `JSON-LD should mention ${tpl.name}`).toContain(tpl.name);
    }

    const manifest = JSON.parse(manifestRaw) as {
      short_name: string;
      display: string;
      icons: Array<{ src: string }>;
    };
    expect(manifest.short_name).toBe('Bilik');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.map((i) => i.src)).toContain('/icon-192.png');
    expect(manifest.icons.map((i) => i.src)).toContain('/icon-512.png');
    expect(swJs).toContain('bilik-shell-');
    expect(pkgJson.version).toBe('1.5.0');

    expect(robotsTxt).toContain('Sitemap: https://bilik.atnan.my.id/sitemap.xml');
    expect(sitemapXml).toContain('<loc>https://bilik.atnan.my.id/</loc>');
    expect(llmsTxt).toContain('https://bilik.atnan.my.id/');
    expect(llmsTxt).toContain('300 DPI');
  });
});
