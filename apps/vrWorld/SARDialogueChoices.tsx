import React,{useEffect,useRef} from 'react';
import { useLanguage } from '../../context/LanguageContext';

/** Choices float over the stage, so dialogue length never moves the cast. */
export function SARDialogueChoices({children}:{children:React.ReactNode}){
  const { t } = useLanguage();
    const list=useRef<HTMLDivElement>(null);
    useEffect(()=>{list.current?.querySelector('button')?.focus({preventScroll:true});},[]);
    return <div className="sar-dialogue-choices"><div ref={list} className="sar-dialogue-choices__list" role="group" aria-label={t('auto_483ee733')}>{children}</div></div>;
}
