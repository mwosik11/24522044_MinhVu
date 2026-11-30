// [LAB5][Ex 3.2] Cầu nối Promise giữa tool WebMCP (chạy ngoài React) và <ConsentDialog/>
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
      resolve(false); // không có UI để hỏi thì mặc định TỪ CHỐI
      return;
    }
    listener({ message, resolve });
  });
}