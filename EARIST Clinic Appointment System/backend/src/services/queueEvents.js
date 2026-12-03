const { EventEmitter } = require('node:events');

const queueEmitter = new EventEmitter();
queueEmitter.setMaxListeners(200);

/**
 * Broadcast a clinic queue mutation event to all connected SSE staff clients.
 */
function emitQueueUpdate({ action, assistant_id = null, reference_code = null } = {}) {
  queueEmitter.emit('queue_updated', {
    action: action || 'updated',
    assistant_id: assistant_id != null ? Number(assistant_id) : null,
    reference_code: reference_code || null,
    timestamp: new Date().toISOString()
  });
}

/**
 * Subscribe to queue_updated events; returns an unsubscribe callback.
 */
function subscribeQueueUpdates(listener) {
  queueEmitter.on('queue_updated', listener);
  return () => queueEmitter.off('queue_updated', listener);
}

module.exports = { emitQueueUpdate, subscribeQueueUpdates };
