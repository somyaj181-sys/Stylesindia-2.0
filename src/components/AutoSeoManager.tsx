import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { resolveRouteSeo } from '../utils/seoEngine';

interface AutoSeoManagerProps {
  path: string;
  params?: URLSearchParams;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!content) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!href) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export const AutoSeoManager: React.FC<AutoSeoManagerProps> = ({ path, params }) => {
  const { products, categories, reviews, pageContent, siteSettings, seoConfig } = useStore();

  useEffect(() => {
    // Always keep search engine verification meta tags synced
    upsertMeta('name', 'google-site-verification', seoConfig.googleVerificationCode.trim());
    upsertMeta('name', 'msvalidate.01', seoConfig.bingVerificationCode.trim());

    const resolved = resolveRouteSeo({
      path,
      searchParams: params,
      products,
      categories,
      reviews,
      pageContent,
      siteSettings,
      seoConfig,
    });

    // Blog detail pages manage their own Article + FAQPage tags & JSON-LD
    if (resolved.skipBodyOverride) {
      return;
    }

    document.title = resolved.title;
    upsertMeta('name', 'description', resolved.description);
    upsertMeta('name', 'keywords', resolved.keywords.join(', '));
    upsertMeta('name', 'robots', resolved.robots);

    // OpenGraph tags
    upsertMeta('property', 'og:type', resolved.ogType);
    upsertMeta('property', 'og:site_name', seoConfig.siteName || 'StylesIndia');
    upsertMeta('property', 'og:title', resolved.title);
    upsertMeta('property', 'og:description', resolved.description);
    upsertMeta('property', 'og:image', resolved.ogImage);
    if (seoConfig.autoCanonicalEnabled) {
      upsertMeta('property', 'og:url', resolved.canonicalUrl);
      upsertCanonical(resolved.canonicalUrl);
    }

    // Twitter / X cards
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', resolved.title);
    upsertMeta('name', 'twitter:description', resolved.description);
    upsertMeta('name', 'twitter:image', resolved.ogImage);

    // Structured JSON-LD
    const scriptId = 'stylesindia-auto-seo-jsonld';
    let jsonLdScript = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (resolved.jsonLd && seoConfig.autoSchemaEnabled) {
      if (!jsonLdScript) {
        jsonLdScript = document.createElement('script');
        jsonLdScript.id = scriptId;
        jsonLdScript.type = 'application/ld+json';
        document.head.appendChild(jsonLdScript);
      }
      jsonLdScript.textContent = JSON.stringify(resolved.jsonLd);
    } else {
      jsonLdScript?.remove();
    }
  }, [path, params, products, categories, reviews, pageContent, siteSettings, seoConfig]);

  return null;
};
