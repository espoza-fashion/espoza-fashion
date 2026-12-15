(() => {
  const sentry = window.Sentry;
  if (!sentry) return;

  const host = location.hostname;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(host);
  const preview = host.endsWith(".espoza-fashion.pages.dev");
  const release = "__SENTRY_RELEASE__";

  function scrubUrl(value) {
    return typeof value === "string" ? value.split(/[?#]/, 1)[0] : value;
  }

  function scrubEvent(event) {
    if (event.request?.url) event.request.url = scrubUrl(event.request.url);
    if (event.request) delete event.request.headers;
    for (const exception of event.exception?.values ?? []) {
      for (const frame of exception.stacktrace?.frames ?? []) {
        if (frame.filename) frame.filename = scrubUrl(frame.filename);
        if (frame.abs_path) frame.abs_path = scrubUrl(frame.abs_path);
      }
    }
    return event;
  }

  sentry.init({
    dsn: "https://40bb37938b711318c560bdfe5b75a522@o4512603935014912.ingest.us.sentry.io/4512603949301760",
    environment: local ? "development" : preview ? "preview" : "production",
    release: release === "__SENTRY_RELEASE__" ? undefined : release,
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    integrations: [sentry.browserTracingIntegration({ traceFetch: false, traceXHR: false })],
    tracesSampleRate: local ? 1.0 : 0.1,
    tracePropagationTargets: [],
    beforeSend: scrubEvent,
    beforeSendSpan(span) {
      span.name = scrubUrl(span.name);
      if (span.attributes) {
        for (const key of ["url.full", "http.url", "http.target", "code.file.path", "browser.script.invoker"]) {
          if (key in span.attributes) span.attributes[key] = scrubUrl(span.attributes[key]);
        }
        delete span.attributes["url.query"];
        delete span.attributes["url.fragment"];
        delete span.attributes["http.request.header.referer"];
      }
      return span;
    },
  });
})();
