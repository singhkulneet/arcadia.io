import progress from './progress.js'
export default {
  id: 'sandbox',
  title: 'Sandbox',
  kind: 'Developer test',
  text: 'Reference game for the shared interfaces. Dev builds only.',
  category: 'classic',
  players: { max: 1 },
  order: 999,
  ready: true,
  progress,
  art: () => '',
}
