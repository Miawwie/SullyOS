
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

export type Language = 'id' | 'en' | 'zh';

const translations = {
  id: {
    language: 'Bahasa',
    settings: 'Pengaturan',
    general: 'Pengaturan Umum',
    apiSettings: 'Pengaturan API',
    languageSettings: 'Bahasa Aplikasi',
    selectLanguage: 'Pilih bahasa tampilan aplikasi',
    indonesian: 'Bahasa Indonesia',
    english: 'Bahasa Inggris',
    chinese: 'Bahasa Mandarin',
    save: 'Simpan',
    cancel: 'Batal',
    back: 'Kembali',
    confirm: 'Konfirmasi',
    loading: 'Memuat...',
    success: 'Berhasil',
    error: 'Terjadi kesalahan',
    networkError: 'Koneksi jaringan gagal',
    systemSettings: 'Pengaturan Sistem',
  },

  en: {
    language: 'Language',
    settings: 'Settings',
    general: 'General Settings',
    apiSettings: 'API Settings',
    languageSettings: 'App Language',
    selectLanguage: 'Select application display language',
    indonesian: 'Indonesian',
    english: 'English',
    chinese: 'Chinese',
    save: 'Save',
    cancel: 'Cancel',
    back: 'Back',
    confirm: 'Confirm',
    loading: 'Loading...',
    success: 'Success',
    error: 'An error occurred',
    networkError: 'Network connection failed',
    systemSettings: 'System Settings',
  },

  zh: {
    language: '语言',
    settings: '设置',
    general: '通用设置',
    apiSettings: 'API 设置',
    languageSettings: '应用语言',
    selectLanguage: '选择应用显示语言',
    indonesian: '印度尼西亚语',
    english: '英语',
    chinese: '中文',
    save: '保存',
    cancel: '取消',
    back: '返回',
    confirm: '确认',
    loading: '加载中...',
    success: '成功',
    error: '发生错误',
    networkError: '网络连接失败',
    systemSettings: '系统设置',
  },
} as const;

type TranslationKey = keyof typeof translations.id;

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<
  LanguageContextType | undefined
>(undefined);

const STORAGE_KEY = 'sully_os_language';

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved === 'id' || saved === 'en' || saved === 'zh') {
      return saved;
    }
  } catch {
    // Use default language if storage is unavailable.
  }

  return 'id';
}

export const LanguageProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [language, setLanguageState] =
    useState<Language>(getInitialLanguage);

  const setLanguage = (next: Language) => {
    setLanguageState(next);

    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      console.warn('Unable to save language preference');
    }
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = (key: TranslationKey): string => {
    return translations[language][key] ??
      translations.id[key];
  };

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage, t }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error(
      'useLanguage must be used within LanguageProvider'
    );
  }

  return context;
};
