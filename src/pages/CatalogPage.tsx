import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

interface CatalogPageProps {
  mode: 'all' | 'women' | 'kids' | 'new';
  initialQuery?: string;
  initialCategory?: string;
  onNavigate: (path: string) => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  mode,
  initialQuery = '',
  initialCategory = '',
  onNavigate,
}) => {
  const { products, categories } = useStore();

  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    mode === 'women'
      ? 'ladies-unstitched-suits'
      : mode === 'kids'
      ? 'kids-jodhpuri-suits'
      : initialCategory || 'all'
  );
  const [selectedOccasion, setSelectedOccasion] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<number>(15000);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'discount' | 'rating'>('featured');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  // Sync mode changes cleanly
  React.useEffect(() => {
    if (mode === 'women') setSelectedCategory('ladies-unstitched-suits');
    else if (mode === 'kids') setSelectedCategory('kids-jodhpuri-suits');
    else if (initialCategory) setSelectedCategory(initialCategory);
    else setSelectedCategory('all');
  }, [mode, initialCategory]);

  React.useEffect(() => {
    setSearchTerm(initialQuery);
  }, [initialQuery]);

  const allColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.colors.forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [products]);

  const allOccasions = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.occasions.forEach((o) => set.add(o)));
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (mode === 'new') {
      list = list.filter((p) => p.isNewArrival);
    }

    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }

    if (selectedOccasion !== 'all') {
      list = list.filter((p) => p.occasions.includes(selectedOccasion));
    }

    if (selectedColor !== 'all') {
      list = list.filter((p) => p.colors.includes(selectedColor));
    }

    list = list.filter((p) => p.sellingPrice <= maxPrice);

    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.embroideryDetails.toLowerCase().includes(q) ||
          p.colors.some((c) => c.toLowerCase().includes(q)) ||
          p.sku.toLowerCase().includes(q)
      );
    }

    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => a.sellingPrice - b.sellingPrice);
        break;
      case 'price-desc':
        list.sort((a, b) => b.sellingPrice - a.sellingPrice);
        break;
      case 'discount':
        list.sort((a, b) => b.discountPercent - a.discountPercent);
        break;
      case 'rating':
        list.sort((a, b) => b.rating - a.rating);
        break;
      default:
        list.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    }

    return list;
  }, [products, mode, selectedCategory, selectedOccasion, selectedColor, maxPrice, searchTerm, sortBy]);

  const pageHeading =
    mode === 'women'
      ? "Women's Collection — Unstitched Embroidered Suits"
      : mode === 'kids'
      ? "Kids' Collection — Royal Jodhpuri Suits"
      : mode === 'new'
      ? 'New Arrivals'
      : 'Shop All Ethnic Couture';

  const pageSubheading =
    mode === 'women'
      ? 'Three-piece unstitched Chanderi, Banarasi silk, and Lucknowi chikankari ensembles crafted for custom tailoring.'
      : mode === 'kids'
      ? 'Structured bandhgala jackets lined in soft cotton mulmul and paired with breathable silk trousers.'
      : mode === 'new'
      ? 'Freshly released weaves and seasonal festive silhouettes from our Jaipur, Varanasi, and Lucknow ateliers.'
      : 'Browse our complete catalog of Ladies’ Unstitched Embroidered Suits and Kids’ Jodhpuri Suits.';

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedCategory(
      mode === 'women' ? 'ladies-unstitched-suits' : mode === 'kids' ? 'kids-jodhpuri-suits' : 'all'
    );
    setSelectedOccasion('all');
    setSelectedColor('all');
    setMaxPrice(15000);
    setSortBy('featured');
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header Banner */}
      <div className="border-b border-[#E6DCCE] pb-8 mb-8">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">StylesIndia Catalog</p>
        <h1 className="font-serif text-3xl sm:text-5xl text-[#2C1E18] mb-3">{pageHeading}</h1>
        <p className="text-sm sm:text-base text-[#6B584C] max-w-2xl">{pageSubheading}</p>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B584C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search fabrics, embroidery, colors, SKU..."
              className="w-full bg-white border border-[#E6DCCE] pl-10 pr-9 py-2.5 text-sm text-[#2C1E18]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B584C] hover:text-[#2C1E18]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFiltersMobile((v) => !v)}
            className="lg:hidden px-3.5 py-2.5 border border-[#E6DCCE] bg-white text-xs font-medium text-[#2C1E18] flex items-center gap-1.5 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-4">
          <p className="text-xs text-[#6B584C] tabular-nums">
            Showing {filteredProducts.length} of {products.length} pieces
          </p>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="bg-white border border-[#E6DCCE] px-3.5 py-2 text-xs font-medium text-[#2C1E18]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="discount">Highest Discount</option>
            <option value="rating">Customer Rating</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Filters */}
        <aside
          className={`lg:col-span-3 bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-6 ${
            showFiltersMobile ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#E6DCCE] pb-3">
            <h2 className="font-serif text-xl text-[#2C1E18]">Refine Selection</h2>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-[#7A2331] hover:underline"
            >
              Reset
            </button>
          </div>

          {/* Category Filter */}
          <div>
            <p className="text-xs font-medium text-[#2C1E18] mb-2.5">Category</p>
            <div className="space-y-2 text-sm">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`block w-full text-left py-1 transition-colors ${
                  selectedCategory === 'all' ? 'text-[#7A2331] font-medium' : 'text-[#6B584C] hover:text-[#2C1E18]'
                }`}
              >
                All Collections
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`block w-full text-left py-1 transition-colors ${
                    selectedCategory === cat.slug
                      ? 'text-[#7A2331] font-medium'
                      : 'text-[#6B584C] hover:text-[#2C1E18]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Occasion Filter */}
          <div className="border-t border-[#E6DCCE]/70 pt-5">
            <label htmlFor="filter-occasion" className="block text-xs font-medium text-[#2C1E18] mb-2">
              Occasion
            </label>
            <select
              id="filter-occasion"
              value={selectedOccasion}
              onChange={(e) => setSelectedOccasion(e.target.value)}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
            >
              <option value="all">All Occasions</option>
              {allOccasions.map((occ) => (
                <option key={occ} value={occ}>
                  {occ}
                </option>
              ))}
            </select>
          </div>

          {/* Color Filter */}
          <div className="border-t border-[#E6DCCE]/70 pt-5">
            <label htmlFor="filter-color" className="block text-xs font-medium text-[#2C1E18] mb-2">
              Color Palette
            </label>
            <select
              id="filter-color"
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
            >
              <option value="all">All Colors</option>
              {allColors.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>

          {/* Price Ceiling */}
          <div className="border-t border-[#E6DCCE]/70 pt-5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-[#2C1E18]">Max Price</span>
              <span className="tabular-nums text-[#7A2331] font-medium">
                ₹{maxPrice.toLocaleString('en-IN')}
              </span>
            </div>
            <input
              type="range"
              min={3000}
              max={15000}
              step={500}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#7A2331]"
            />
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {filteredProducts.length === 0 ? (
            <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-12 text-center">
              <h3 className="font-serif text-2xl text-[#2C1E18] mb-2">No matching ensembles found</h3>
              <p className="text-sm text-[#6B584C] mb-6">
                Try broadening your price ceiling or clearing active filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] transition-colors"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
