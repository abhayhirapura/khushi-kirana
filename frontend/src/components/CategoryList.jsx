import React, { useEffect, useState } from 'react';
import { ALLOWED_CATEGORIES } from '@khushi/shared';
import API from '../services/api.js';
import { useStore } from '../context/StoreContext.jsx';

const FALLBACK_CATEGORIES = ALLOWED_CATEGORIES.map((name) => ({ name }));

const CategoryList = ({ selectedCategory, onSelectCategory }) => {
  const { lang, strings, lowBandwidth } = useStore();
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);

  useEffect(() => {
    API.get('/products/categories')
      .then(({ data }) => {
        if (Array.isArray(data) && data.length > 0) {
          setCategories(data.filter((c) => ALLOWED_CATEGORIES.includes(c.name)));
        }
      })
      .catch(() => {
        // use safe fallback
      });
  }, []);

  const getCatLabel = (cat) => {
    if (lang === 'hi' && cat.nameHi) return cat.nameHi;
    if (lang === 'gu' && cat.nameGu) return cat.nameGu;
    if (lang === 'hi-Latn' && cat.nameHinglish) return cat.nameHinglish;
    return strings.categoryNames?.[cat.name] || cat.name;
  };

  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        onClick={() => onSelectCategory('')}
        className={`min-h-[48px] px-5 py-2.5 rounded-2xl font-bold text-sm border-2 transition flex items-center gap-2 ${
          selectedCategory === ''
            ? 'bg-emerald-600 border-emerald-600 text-white shadow'
            : 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-500'
        }`}
      >
        <span>{strings.allItems}</span>
      </button>

      {categories.map((cat) => (
        <button
          key={cat.name}
          type="button"
          onClick={() => onSelectCategory(cat.name)}
          className={`min-h-[48px] px-4 py-2 rounded-2xl font-bold text-sm border-2 transition flex items-center gap-2.5 ${
            selectedCategory === cat.name
              ? 'bg-emerald-600 border-emerald-600 text-white shadow'
              : 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-500'
          }`}
        >
          {!lowBandwidth && cat.image && (
            <img src={cat.image} alt={getCatLabel(cat)} className="w-7 h-7 rounded-lg object-cover" loading="lazy" />
          )}
          <span>{getCatLabel(cat)}</span>
        </button>
      ))}
    </div>
  );
};

export default CategoryList;
