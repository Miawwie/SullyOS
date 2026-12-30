/**
 * 一份配置和一条预设是不是同一套。不碰 React、不碰存储。
 */

import type { APIConfig, ApiPreset } from '../types';
import { normalizeApiBaseUrl, normalizeApiCredential, normalizeApiModel } from './apiConfigNormalize';
import { normalizeLlmBaseUrl, llmApiType } from './llmEndpoint';

/** 接口类型及三件套一致才算同一预设；归一化后比较，避免末尾斜杠或空格造成假不一致。 */
export function presetMatchesConfig(
  preset: ApiPreset,
  config: Pick<APIConfig, 'baseUrl' | 'apiKey' | 'model'> & Partial<Pick<APIConfig, 'apiType' | 'customProtocol'>>,
): boolean {
  const presetKind = preset.config.apiType ?? llmApiType(preset.config);
  const configKind = config.apiType ?? llmApiType(config);
  return presetKind === configKind
    && (presetKind !== 'custom' || (preset.config.customProtocol ?? 'openai') === (config.customProtocol ?? 'openai'))
    && llmApiType(preset.config) === llmApiType(config)
    && normalizeLlmBaseUrl(normalizeApiBaseUrl(preset.config.baseUrl), llmApiType(preset.config)) === normalizeLlmBaseUrl(normalizeApiBaseUrl(config.baseUrl), llmApiType(config))
    && normalizeApiCredential(preset.config.apiKey) === normalizeApiCredential(config.apiKey)
    && normalizeApiModel(preset.config.model) === normalizeApiModel(config.model);
}
