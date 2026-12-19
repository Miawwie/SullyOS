import React, {useEffect, useRef} from 'react';
import {loadPetRuntime, type PetAct, type Project} from '../../utils/desktopPet/runtime';
import {recordPetPerformance} from '../../utils/desktopPet/actions';
import { useLanguage } from '../../context/LanguageContext';

export type PetPerformance = {act:PetAct;ids:string[];projects:Project[]};

export function PetEnsemble({performance,unit,onEnd,onFailure}:{performance:PetPerformance;unit:number;onEnd:()=>void;onFailure:()=>void}){
  const { t } = useLanguage();
    const host=useRef<HTMLDivElement>(null);
    const callbacks=useRef({onEnd,onFailure});
    callbacks.current={onEnd,onFailure};
    useEffect(()=>{
        const slot=document.createElement('div');
        host.current!.append(slot);
        let live=true,dispose:(()=>void)|undefined;
        void loadPetRuntime().then(async runtime=>{
            if(!live)return;
            dispose=await runtime.mountPetEnsemble(slot,performance.projects,performance.act.id,()=>{if(live)callbacks.current.onEnd();});
            if(!live)dispose();
            else recordPetPerformance(performance.projects.length);
        }).catch(()=>{if(live)callbacks.current.onFailure();});
        return ()=>{live=false;dispose?.();slot.remove();};
    },[performance]);
    const sceneWidth=performance.projects.length===2?564:788;
    return <div className="pet-ensemble" style={{width:unit*sceneWidth}} aria-label={performance.act.label}>
        <div ref={host}/>
        <button type="button" onClick={onEnd} aria-label={t('auto_296443b3')}>×</button>
    </div>;
}
