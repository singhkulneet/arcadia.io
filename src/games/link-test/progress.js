// Link Test is a trial, so it has one small goal and no daily challenge: a challenge that needs a second person would nag.
export default {
  stats: [{ id: 'links', label: 'Links made', of: d => d.links || 0 }],
  goals: [{ id: 'first-link', title: 'Hello, over there', text: 'Join a friend\'s device once', of: d => d.links || 0, goal: 1 }],
}
