import React from 'react';
import {HOME_SCHEDULE_RECOMMENDATION} from '../../utils/homeScheduleRecommendation';
import './homeScheduleTip.css';
import { useLanguage } from '../../context/LanguageContext';

export default function HomeScheduleTip(){
  const { t } = useLanguage();
 return <aside className="home-schedule-tip" aria-label={t('auto_85f1abf4')}><strong>{t('auto_23292254')}</strong><p>{HOME_SCHEDULE_RECOMMENDATION}</p><small>{t('auto_66c9d4e8')}</small></aside>;
}
