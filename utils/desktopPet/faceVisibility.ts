import { tx } from '../../context/LanguageContext';
const labels = {eyes:tx('眼睛'), brows:tx('眉毛'), nose:tx('鼻子'), mouth:tx('嘴巴'), effects:tx('脸部特效')} as const;
export type FaceFeature = keyof typeof labels;
const keys = Object.keys(labels) as FaceFeature[];

// Old projects used one flag. Only consume known boolean keys from imported artwork.
export function hiddenFeatures(project?: Record<string, unknown>) {
    const hidden = project?.hiddenFeatures as Record<string, unknown> | undefined;
    return keys.filter(key => project?.hideFace === true || hidden?.[key] === true);
}

export function hiddenFeatureNames(project?: Record<string, unknown>) {
    return hiddenFeatures(project).map(key => labels[key]);
}

// Only saved segmented bodies use the hair base. An old look stays unchanged
// until the user saves it from the studio, even after a quick outfit change.
export function supportsHairBase(project: Record<string, unknown>) {
    const { version, figure } = project;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 19) return false;
    if (!figure || typeof figure !== 'object' || Array.isArray(figure) || !('body' in figure)) return false;
    return figure.body === '01' || figure.body === '02';
}
