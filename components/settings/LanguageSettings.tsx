
import React from 'react';
import { useLanguage, Language } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const LanguageSettings: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();

  const languages: {
    id: Language;
    label: string;
    flag: string;
  }[] = [
    {
      id: 'id',
      label: 'Bahasa Indonesia',
      flag: '🇮🇩',
    },
    {
      id: 'en',
      label: 'English',
      flag: '🇬🇧',
    },
    {
      id: 'zh',
      label: tx('简体中文'),
      flag: '🇨🇳',
    },
  ];

  return (
    <section className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-700">
          {t('languageSettings')}
        </h2>

        <p className="text-sm text-slate-400 mt-1">
          {t('selectLanguage')}
        </p>
      </div>

      <div className="space-y-2">
        {languages.map((item) => {
          const selected = language === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => { setLanguage(item.id); window.setTimeout(() => window.location.reload(), 150); }}
              aria-pressed={selected}
              className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all ${
                selected
                  ? 'border-blue-400 bg-blue-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <span className="text-xl">
                  {item.flag}
                </span>

                <span className="text-sm font-medium text-slate-700">
                  {item.label}
                </span>
              </span>

              {selected && (
                <span className="text-blue-500 font-bold">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default LanguageSettings;
