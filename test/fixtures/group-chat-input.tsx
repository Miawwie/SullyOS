import React from 'react';
import { createRoot } from 'react-dom/client';
import { OSProvider } from '../../context/OSContext';
import { MusicProvider } from '../../context/MusicContext';
import GroupChat from '../../apps/GroupChat';
import { LanguageProvider } from '../../context/LanguageContext';
createRoot(document.getElementById('root')!).render(<LanguageProvider><OSProvider><MusicProvider><GroupChat/></MusicProvider></OSProvider></LanguageProvider>);
