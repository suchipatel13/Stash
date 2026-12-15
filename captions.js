"use strict";
const inflight = new Map();
async function captionRequest(id) {
    if (!/^\d{15,22}$/.test(id))
        return { error: 'Unsupported link' };
    if (inflight.has(id))
        return inflight.get(id);
    const task = (async () => {
        try {
            const response = await fetch('https://stash-caption-lookup.localpesto1.chatgpt.site/caption', { method: 'POST', body: id, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(26000) });
            if (!response.headers.get('content-type')?.includes('application/json'))
                return { stop: 'Caption service returned HTTP ' + response.status };
            const result = await response.json();
            if (result.stop)
                return { stop: String(result.stop) };
            if (!response.ok)
                return { stop: 'Caption service returned HTTP ' + response.status };
            if (typeof result.text !== 'string' || !result.text.trim())
                return { error: result.error || 'No public caption' };
            const creator = /^[\w.-]+$/.test(result.creator || '') ? result.creator : '';
            return { text: result.text.slice(0, 420), creator };
        }
        catch {
            return { stop: 'Caption service could not be reached.' };
        }
    })();
    inflight.set(id, task);
    try {
        return await task;
    }
    finally {
        inflight.delete(id);
    }
}
