const SILENCE_LIMIT = 10_000;

// A poll whose answer never comes blocks every later one. This gives up after 10 s without a single byte, so a slow
// download still finishes. Reads only: a write that stops answering may already be saved.
export async function pollFetch(input: RequestInfo | URL | string, init?: RequestInit): Promise<Response> {
  const silence = new AbortController();
  const giveUp = () => silence.abort(new Error("La API ha dejado de responder."));
  let timer = setTimeout(giveUp, SILENCE_LIMIT);
  const signal = init?.signal ? AbortSignal.any([init.signal, silence.signal]) : silence.signal;

  try {
    const response = await fetch(input, { ...init, signal });
    const body = response.body?.pipeThrough(
      new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
        transform(chunk, controller) {
          clearTimeout(timer);
          timer = setTimeout(giveUp, SILENCE_LIMIT);
          controller.enqueue(chunk);
        },
        flush: () => clearTimeout(timer),
      }),
    );
    return new Response(body, response);
  } catch (error) {
    clearTimeout(timer);
    throw error;
  }
}
