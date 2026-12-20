import React, { useState } from 'react';
import type { APIConfig, CharacterProfile } from '../../types';
import { canSynthesizeSpeech } from '../../utils/ttsRouter';
import { normalizeFishReferenceId, resolveFishModel } from '../../utils/fishAudioTts';
import { testCompanionVoice } from '../../utils/companion/apiTests';
import { CompanionApiTest, type BeginCompanionTest } from './CompanionApiTest';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

/** A real Fish request using this form's credentials, without changing the active engine. */
export function FishVoiceTest({ api, characters, begin = () => {} }: {
  api: APIConfig; characters: CharacterProfile[]; begin?: BeginCompanionTest;
}) {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState('');
  const char = characters.find(item => item.id === selectedId)
    ?? characters.find(item => item.voiceProfile?.fishReferenceId) ?? characters[0];
  const fishApi: APIConfig = { ...api, ttsProvider: 'fishaudio' };
  const reference = normalizeFishReferenceId(char?.voiceProfile?.fishReferenceId);
  const model = resolveFishModel(char, api);
  return <div className="companion-fish-test">
    {characters.length > 1 && <label>{t('auto_e151d5f8')}<select aria-label={t('auto_61f41321')} value={char?.id || ''} onChange={event => setSelectedId(event.target.value)}>
      {characters.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>}
    <p>{tx('鱼声模型：{model} · 音色：', { model })}{reference || t('auto_336d0eca')}</p>
    <CompanionApiTest label={t('auto_1c7052a3')} config={{ apiKey: api.fishAudioApiKey, model, reference, charId: char?.id, speed: char?.voiceProfile?.speed }}
      description={t('auto_8722e207')}
      disabled={!char || !canSynthesizeSpeech(char, fishApi)} begin={begin}
      run={(signal, progress) => testCompanionVoice(fishApi, char!, signal, progress)}/>
    {!char ? <p>{t('auto_fdda3b8d')}</p> : !reference ? <p>{t('auto_cf2c794c')}</p>
      : !canSynthesizeSpeech(char, fishApi) && <p>{t('auto_4e960f09')}</p>}
  </div>;
}
