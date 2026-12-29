/**
 * 气泡里的 "[HTML 卡片]" 是客户端丢掉 [html] 源码后留下的占位，不是模型该学的写法。
 * 从 AI 的历史回复里拿掉，免得模型（尤其 Gemini）照抄它、不再输出 [[ACTION:...]]。
 */
export function stripHtmlCardPlaceholder(content: string): string {
    if (!/\[HTML ?卡片\]/.test(content)) return content;
    return content.replace(/\[HTML ?卡片\]/g, '').trim() || '…';
}
