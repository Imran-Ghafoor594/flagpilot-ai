// Next's internal request URL may use localhost even for a 127.0.0.1 browser.
export function localRequest(request: Request, port: 3000 | 3001) {
  const host = request.headers.get("host");
  if (host !== "localhost:" + port && host !== "127.0.0.1:" + port)
    return false;
  const origin = request.headers.get("origin");
  return origin === null || origin === "http://" + host;
}
