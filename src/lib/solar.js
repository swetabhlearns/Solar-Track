export function buildSolarSessions(events) {
  const sorted = [...events].sort((left, right) => new Date(left.timestamp) - new Date(right.timestamp));
  const sessions = [];
  let openEvent = null;

  for (const event of sorted) {
    if (event.type === 'ON') {
      openEvent = event;
      continue;
    }

    if (event.type === 'OFF' && openEvent) {
      sessions.push({
        id: `${openEvent.id}-${event.id}`,
        start: openEvent.timestamp,
        end: event.timestamp,
        note: [openEvent.note, event.note].filter(Boolean).join(' | '),
      });
      openEvent = null;
    }
  }

  return { sessions, openEvent, sorted };
}
