import React, { useEffect, useMemo, useState } from 'react';
import { Check, Globe, Image as ImageIcon, RotateCcw, Search } from 'lucide-react';
import type { Product, StaffRole } from '../types';
import { hasPermission, resolveProductSeo } from '../utils/commerce';

interface AdminSeoManagerProps {
  products: Product[];
  storeName: string;
  role: StaffRole;
  getHeaders: () => Record<string, string>;
  onRefresh: () => void;
}

export const AdminSeoManager: React.FC<AdminSeoManagerProps> = ({
  products,
  storeName,
  role,
  getHeaders,
  onRefresh,
}) => {
  const canWrite = hasPermission(role, 'products:write');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number>(() => products[0]?.id ?? 0);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [ogTitle, setOgTitle] = useState('');
  const [ogDescription, setOgDescription] = useState('');
  const [ogImage, setOgImage] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, query]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? products[0] ?? null,
    [products, selectedId]
  );

  useEffect(() => {
    if (!activeProduct) return;
    setSelectedId(activeProduct.id);
    setMetaTitle(activeProduct.metaTitle || '');
    setMetaDescription(activeProduct.metaDescription || '');
    setOgTitle(activeProduct.ogTitle || '');
    setOgDescription(activeProduct.ogDescription || '');
    setOgImage(activeProduct.ogImage || '');
    setStatusMsg('');
    setErrorMsg('');
  }, [activeProduct?.id, activeProduct?.metaTitle, activeProduct?.metaDescription, activeProduct?.ogTitle, activeProduct?.ogDescription, activeProduct?.ogImage]);

  const livePreview = useMemo(() => {
    if (!activeProduct) return null;
    return resolveProductSeo(
      {
        name: activeProduct.name,
        shortDescription: activeProduct.shortDescription,
        imageUrl: activeProduct.imageUrl,
        metaTitle,
        metaDescription,
        ogTitle,
        ogDescription,
        ogImage,
      },
      storeName
    );
  }, [activeProduct, metaTitle, metaDescription, ogTitle, ogDescription, ogImage, storeName]);

  const handleAutoFill = () => {
    if (!activeProduct) return;
    const suggestedTitle = `${activeProduct.name} | ${storeName}`.slice(0, 60);
    const suggestedDesc = `${activeProduct.shortDescription} Instant one-time digital license at ${storeName}.`.slice(
      0,
      158
    );
    setMetaTitle(suggestedTitle);
    setMetaDescription(suggestedDesc);
    setOgTitle(suggestedTitle);
    setOgDescription(suggestedDesc);
    setOgImage(activeProduct.imageUrl);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct || !canWrite) return;
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/admin/products/${activeProduct.id}/seo`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({
          metaTitle,
          metaDescription,
          ogTitle,
          ogDescription,
          ogImage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not save SEO metadata.');
        return;
      }
      setStatusMsg('SEO & Open Graph metadata saved and synced to storefront.');
      onRefresh();
    } catch {
      setErrorMsg('Network error while saving SEO metadata.');
    } finally {
      setSaving(false);
    }
  };

  const titleLen = (metaTitle || livePreview?.metaTitle || '').length;
  const descLen = (metaDescription || livePreview?.metaDescription || '').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">SEO Metadata Manager</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Customize search engine meta titles, descriptions, and Open Graph social cards for each digital product.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {products.filter((p) => resolveProductSeo(p, storeName).hasCustomSeo).length} / {products.length} customized
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Product Selector List */}
        <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-hidden">
          <div className="p-3 border-b border-[#E2E8F0] dark:border-[#1E2433]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Filter products in SEO manager"
                placeholder="Filter products..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433] max-h-[540px] overflow-y-auto">
            {filteredProducts.map((product) => {
              const resolved = resolveProductSeo(product, storeName);
              const isSelected = activeProduct?.id === product.id;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => setSelectedId(product.id)}
                  className={`w-full p-3.5 text-left transition-colors flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#4F6EF7]/10 text-[#0F172A] dark:text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-[#161B26]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{product.name}</p>
                    <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">/{product.slug}</p>
                  </div>
                  <span
                    className={`text-[11px] font-medium shrink-0 ${
                      resolved.hasCustomSeo ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {resolved.hasCustomSeo ? 'Custom' : 'Default'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: SEO Editor + Live Previews */}
        {activeProduct && livePreview ? (
          <div className="lg:col-span-8 space-y-6">
            <form
              onSubmit={handleSave}
              className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0] dark:border-[#1E2433]">
                <div>
                  <h3 className="text-sm font-semibold">{activeProduct.name}</h3>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">Slug: /{activeProduct.slug}</p>
                </div>
                <button
                  type="button"
                  onClick={handleAutoFill}
                  disabled={!canWrite}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#181F2E] disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Auto-Fill Optimal Tags
                </button>
              </div>

              {/* Search Engine Meta Tags */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="seo-meta-title" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Meta Title (&lt;title&gt;)
                    </label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        titleLen > 60 ? 'text-amber-500' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {titleLen} / 60 chars
                    </span>
                  </div>
                  <input
                    id="seo-meta-title"
                    maxLength={120}
                    placeholder={`${activeProduct.name} — ${storeName}`}
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="seo-meta-desc" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Meta Description (&lt;meta name=&quot;description&quot;&gt;)
                    </label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        descLen > 160 ? 'text-amber-500' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {descLen} / 160 chars
                    </span>
                  </div>
                  <textarea
                    id="seo-meta-desc"
                    rows={2}
                    maxLength={300}
                    placeholder={activeProduct.shortDescription}
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                  />
                </div>
              </div>

              {/* Open Graph Social Card Tags */}
              <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E2433] space-y-4">
                <p className="text-xs font-semibold text-[#4F6EF7]">Open Graph &amp; Social Share Tags</p>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="seo-og-title" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Open Graph Title (og:title)
                    </label>
                    <input
                      id="seo-og-title"
                      maxLength={120}
                      placeholder={livePreview.metaTitle}
                      value={ogTitle}
                      onChange={(e) => setOgTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="seo-og-image" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Open Graph Image URL (og:image)
                      </label>
                      <button
                        type="button"
                        onClick={() => setOgImage(activeProduct.imageUrl)}
                        className="text-[11px] text-[#4F6EF7] hover:underline"
                      >
                        Use cover
                      </button>
                    </div>
                    <input
                      id="seo-og-image"
                      placeholder={activeProduct.imageUrl}
                      value={ogImage}
                      onChange={(e) => setOgImage(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="seo-og-desc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Open Graph Description (og:description)
                  </label>
                  <textarea
                    id="seo-og-desc"
                    rows={2}
                    maxLength={300}
                    placeholder={livePreview.metaDescription}
                    value={ogDescription}
                    onChange={(e) => setOgDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                  />
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs text-rose-500">
                  {errorMsg}
                </p>
              )}
              {statusMsg && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  {statusMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={!canWrite || saving}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors disabled:opacity-40"
                >
                  {saving ? 'Saving...' : 'Save SEO Metadata'}
                </button>
              </div>
            </form>

            {/* Live Search Engine & Open Graph Previews */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Globe className="w-3.5 h-3.5 text-[#4F6EF7]" />
                  <span>Search Result Preview</span>
                </div>
                <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 truncate">
                  {typeof window !== 'undefined' ? window.location.origin : 'https://kryptonvault.store'}/products/{activeProduct.slug}
                </p>
                <p className="text-sm font-semibold text-[#4F6EF7] line-clamp-1">
                  {livePreview.metaTitle}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {livePreview.metaDescription}
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-hidden">
                <div className="aspect-[16/9] bg-[#141925] relative overflow-hidden flex items-center justify-center">
                  {livePreview.ogImage ? (
                    <img
                      src={livePreview.ogImage}
                      alt={livePreview.ogTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-slate-500" />
                  )}
                </div>
                <div className="p-3.5 space-y-1">
                  <p className="text-[10px] font-mono text-slate-500 truncate">{storeName}</p>
                  <p className="text-xs font-semibold line-clamp-1">{livePreview.ogTitle}</p>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{livePreview.ogDescription}</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-8 p-8 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] text-sm text-slate-500">
            No products available to configure SEO metadata.
          </div>
        )}
      </div>
    </div>
  );
};
