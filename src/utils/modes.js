export const MODES = [
  {
    id: 'svg',
    name: 'SVG Art',
    icon: '🎨',
    systemPrompt: 'Generate ONLY valid SVG code for an image. No markdown, no explanation, just raw SVG. Make it colorful and detailed and funny. Use viewBox="0 0 400 400".',
    renderMode: 'svg',
  },
  {
    id: 'poem',
    name: 'Silly Poetry',
    icon: '✍️',
    systemPrompt: 'Write a short, funny poem. Be creative and silly. Keep it under 12 lines.',
    renderMode: 'text',
  },
  {
    id: 'webapp',
    name: 'Web App',
    icon: '🌐',
    systemPrompt: 'Generate ONLY a complete, self-contained HTML document with inline CSS and JS. The output will be rendered in a 400x600 iframe. No markdown fences, no explanation. Include <!DOCTYPE html> and make it visually appealing, interactive, and funny.',
    renderMode: 'html',
  },
];

export function getModeForRound(round) {
  return MODES[(round - 1) % MODES.length];
}
