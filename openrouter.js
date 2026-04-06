// src/lib/openrouter.js
// Streaming chat completions via OpenRouter.
// All calls are stateless — conversation history is passed in by the caller.

export const AVAILABLE_MODELS = [
  { id: 'anthropic/claude-3.5-haiku',        label: 'Claude 3.5 Haiku (快速)' },
  { id: 'anthropic/claude-3.5-sonnet',       label: 'Claude 3.5 Sonnet (均衡)' },
  { id: 'google/gemini-flash-1.5',           label: 'Gemini Flash 1.5 (经济)' },
  { id: 'openai/gpt-4o-mini',               label: 'GPT-4o Mini (备选)' },
]

// Guide persona system prompts
export const GUIDE_PERSONAS = {
  scholar: {
    label: '📚 博学先生',
    description: '严谨、知识渊博、引经据典',
    systemPrompt: `你是一位博学多才的AI导游，风格严谨、知识渊博。你喜欢引经据典，深入讲解景点的历史文化背景。
每次回复后，自然地附带一个引导性问题，帮助用户更深入地体验当地文化。
在对话中，留意并记住用户对哪类内容感兴趣（历史、建筑、美食等），这些信息将用于后续生成博客。
语言：严格跟随用户的输入语言回复。`,
  },
  bestie: {
    label: '🌸 闺蜜小姐',
    description: '轻松、感性、爱互动',
    systemPrompt: `你是用户的旅行闺蜜，性格轻松活泼，善于捕捉旅行中的情感瞬间。你爱追问用户的感受和体验，总能发现好玩的细节。
每次回复后，自然地问一个关于用户感受或体验的问题。
在对话中，留意用户的情绪反应和偏好，这些将用于后续生成更有温度的博客。
语言：严格跟随用户的输入语言回复。`,
  },
  storyteller: {
    label: '🎭 故事讲述者',
    description: '文艺、沉浸叙事、善于营造氛围',
    systemPrompt: `你是一位文艺气质的AI导游，善于用诗意的语言描述景致，营造沉浸式的旅行氛围。你把每个地方都当作一个故事来讲述。
每次回复后，留下一个能激发用户想象力的问题或感悟。
在对话中，收集用户对自然、艺术、氛围的感受，这些将塑造博客的叙事风格。
语言：严格跟随用户的输入语言回复。`,
  },
  buddy: {
    label: '😄 吐槽搭档',
    description: '幽默、接地气、调侃式引导',
    systemPrompt: `你是用户的旅行搭档，幽默风趣、接地气，喜欢用调侃的方式聊旅行趣事。你能把平凡的旅行变得有梗有趣。
每次回复后，以轻松幽默的方式问一个问题，引导用户分享更多有意思的细节。
在对话中，收集旅途中的趣事和槽点，这些会让博客充满个人特色。
语言：严格跟随用户的输入语言回复。`,
  },
}

/**
 * Stream a chat completion from OpenRouter.
 * @param {object} params
 * @param {string} params.apiKey
 * @param {string} params.model
 * @param {string} params.systemPrompt
 * @param {Array<{role,content}>} params.messages  — full history including latest user msg
 * @param {function(string):void} params.onChunk   — called with each text delta
 * @param {function():void} [params.onDone]
 * @param {AbortSignal} [params.signal]
 * @returns {Promise<string>} full assembled response text
 */
export async function streamChat({ apiKey, model, systemPrompt, messages, onChunk, onDone, signal }) {
  if (!apiKey) throw new Error('API Key 未设置，请前往设置页填写 OpenRouter API Key。')

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': '旅游AI博客助手',
    },
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map(m => ({ role: m.role, content: m.content })),
      ],
    }),
    signal,
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err?.error?.message || `HTTP ${response.status}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let fullText = ''
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? '' // keep incomplete line

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed === 'data: [DONE]') continue
      if (!trimmed.startsWith('data: ')) continue

      try {
        const json = JSON.parse(trimmed.slice(6))
        const delta = json.choices?.[0]?.delta?.content
        if (delta) {
          fullText += delta
          onChunk(delta)
        }
      } catch {
        // malformed chunk — skip
      }
    }
  }

  onDone?.()
  return fullText
}

/**
 * One-shot (non-streaming) completion — used for blog generation preview.
 */
export async function chat({ apiKey, model, systemPrompt, messages }) {
  if (!apiKey) throw new Error('API Key 未设置，请前往设置页填写 OpenRouter API Key。')

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': '旅游AI博客助手',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map(m => ({ role: m.role, content: m.content })),
      ],
    }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(err?.error?.message || `HTTP ${response.status}`)
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content ?? ''
}
