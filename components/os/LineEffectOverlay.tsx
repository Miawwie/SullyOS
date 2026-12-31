import React from "react";
import { AmbientLines } from "../../utils/lineEffects/ambient-lines";
import { normalizeLineEffectConfig,type LineEffectConfig } from "../../utils/lineEffects/config";
const LineEffectOverlay:React.FC<{config?:LineEffectConfig}>=({config})=>{const value=normalizeLineEffectConfig(config);if(!value.enabled||!value.effects.length)return null;return <AmbientLines effects={value.effects} density={value.density} speed={value.speed} color={value.keyColor} intensity={value.intensity}/>;};
export default React.memo(LineEffectOverlay);
