// [LAB5][Ex 3.2] Promise bridge between WebMCP tools (running outside React) and <ConsentDialog/>
let listener = null;

export function subscribeConsent(fn) {
  listener = fn;
  return () => {
    if (listener === fn) listener = null;
  };
}

export function requestConsent(message) {
  return new Promise((resolve) => {
    if (!listener) {
      resolve(false); // no UI to ask → DENY by default
      return;
    }
    listener({ message, resolve });
  });
}