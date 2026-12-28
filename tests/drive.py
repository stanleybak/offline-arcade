# drive.py out.png URL seconds [js-at-end] [js-at-start] : runs the game in headless Chrome and saves a screenshot.
# WS=width,height sets the window size; OFFLINE=1 cuts the network and reloads before the end, to test the offline cache.
import sys, json, time, subprocess, urllib.request, base64, websocket, tempfile, shutil
out, q, secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
import os
WS = os.environ.get("WS", "412,915")
import socket
_s = socket.socket(); _s.bind(("127.0.0.1", 0)); PORT = _s.getsockname()[1]; _s.close()  # a free port, so several runs can go at once
prof = tempfile.mkdtemp(prefix="rtchrome_")
p = subprocess.Popen(["google-chrome", "--headless=new", "--no-sandbox", "--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars",
                      "--window-size=" + WS, f"--remote-debugging-port={PORT}", "--remote-allow-origins=*", f"--user-data-dir={prof}", "about:blank"],
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json")); break
        except Exception: time.sleep(0.2)
    ws = websocket.create_connection([t for t in tabs if t["type"] == "page"][0]["webSocketDebuggerUrl"])
    n = [0]
    def call(method, **params):
        n[0] += 1; ws.send(json.dumps({"id": n[0], "method": method, "params": params}))
        while True:
            m = json.loads(ws.recv())
            if m.get("method") in ("Runtime.exceptionThrown", "Log.entryAdded") or (m.get("method") == "Runtime.consoleAPICalled" and m["params"]["type"] in ("error", "warning")): print("CONSOLE", json.dumps(m["params"])[:400], flush=True)
            if m.get("id") == n[0]: return m.get("result", {})
    call("Runtime.enable"); call("Log.enable")
    _w, _h = [int(v) for v in WS.split(",")]
    call("Emulation.setDeviceMetricsOverride", width=_w, height=_h, deviceScaleFactor=1, mobile=True)  # headless Chrome ignores window sizes under 500 px wide
    call("Page.navigate", url=(q if q.startswith("http") else "http://127.0.0.1:8769/index.html?" + q))
    time.sleep(1.5)
    if len(sys.argv) > 5: call("Runtime.evaluate", expression=sys.argv[5])
    t0 = time.time()
    while time.time() - t0 < secs:
        time.sleep(min(20, secs))
        r = call("Runtime.evaluate", expression="document.title")
        print(f"{time.time()-t0:5.1f}s", r.get("result", {}).get("value"), flush=True)
    if os.environ.get("OFFLINE"):
        call("Network.enable"); call("Network.emulateNetworkConditions", offline=True, latency=0, downloadThroughput=0, uploadThroughput=0)
        call("Page.reload"); time.sleep(2.5)
    if len(sys.argv) > 4: print(call("Runtime.evaluate", expression=sys.argv[4], returnByValue=True).get("result", {}).get("value"))
    open(out, "wb").write(base64.b64decode(call("Page.captureScreenshot", format="png")["data"]))
finally:
    p.terminate(); p.wait(timeout=10); shutil.rmtree(prof, ignore_errors=True)
