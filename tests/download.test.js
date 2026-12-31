"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var download = require("../docs/download.js");

var PROD_MAC_URL =
  "https://github.com/centific-cn/OneformaClient-releases/releases/download/latest-prod/OneForma-modern-0.1.26.dmg";
var PROD_WIN_URL =
  "https://github.com/centific-cn/OneformaClient-releases/releases/download/latest-prod/OneForma-modern-0.1.25.exe";
var QA_MAC_URL =
  "https://github.com/centific-cn/OneformaClient-releases/releases/download/latest-qa/OneForma-modern-0.1.27-qa.dmg";
var QA_WIN_URL =
  "https://github.com/centific-cn/OneformaClient-releases/releases/download/latest-qa/OneForma-modern-0.1.27-qa.exe";

test("Azure static website host resolves latest-prod and latest-qa to same-origin relative paths", function () {
  var host = "oneformareleasesprod.z7.web.core.windows.net";
  assert.equal(download.isSameOriginReleaseHost(host), true);
  assert.equal(
    download.resolveDownloadUrl(PROD_MAC_URL, host),
    "/releases/latest-prod/OneForma-modern-0.1.26.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(PROD_WIN_URL, host),
    "/releases/latest-prod/OneForma-modern-0.1.25.exe"
  );
  assert.equal(
    download.resolveDownloadUrl(QA_MAC_URL, host),
    "/releases/latest-qa/OneForma-modern-0.1.27-qa.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(QA_WIN_URL, host),
    "/releases/latest-qa/OneForma-modern-0.1.27-qa.exe"
  );
});

test("Azure Front Door host resolves latest-prod and latest-qa to same-origin relative paths", function () {
  var host = "oneforma-releases-gac9fmaafgexbug0.a01.azurefd.net";
  assert.equal(download.isSameOriginReleaseHost(host), true);
  assert.equal(
    download.resolveDownloadUrl(PROD_MAC_URL, host),
    "/releases/latest-prod/OneForma-modern-0.1.26.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(QA_WIN_URL, host),
    "/releases/latest-qa/OneForma-modern-0.1.27-qa.exe"
  );
});

test("Hostname comparison is case-insensitive", function () {
  assert.equal(
    download.resolveDownloadUrl(
      PROD_MAC_URL,
      "ONEFORMARELEASESPROD.Z7.WEB.CORE.WINDOWS.NET"
    ),
    "/releases/latest-prod/OneForma-modern-0.1.26.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(
      QA_MAC_URL,
      "OneForma-Releases-gac9fmaafgexbug0.a01.AzureFD.net"
    ),
    "/releases/latest-qa/OneForma-modern-0.1.27-qa.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(PROD_MAC_URL, "DOWNLOAD.ONEFORMA.COM"),
    "/releases/latest-prod/OneForma-modern-0.1.26.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(PROD_WIN_URL, "DOWNLOAD.ONEFORMA.COM"),
    "/releases/latest-prod/OneForma-modern-0.1.25.exe"
  );
});

test("download.oneforma.com resolves latest-prod and latest-qa to same-origin relative paths", function () {
  var host = "download.oneforma.com";
  assert.equal(download.isSameOriginReleaseHost(host), true);
  assert.equal(
    download.resolveDownloadUrl(PROD_MAC_URL, host),
    "/releases/latest-prod/OneForma-modern-0.1.26.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(QA_MAC_URL, host),
    "/releases/latest-qa/OneForma-modern-0.1.27-qa.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(PROD_WIN_URL, host),
    "/releases/latest-prod/OneForma-modern-0.1.25.exe"
  );
  assert.equal(
    download.resolveDownloadUrl(QA_WIN_URL, host),
    "/releases/latest-qa/OneForma-modern-0.1.27-qa.exe"
  );
});

test("centific-cn.github.io keeps GitHub Releases URLs unchanged", function () {
  var host = "centific-cn.github.io";
  assert.equal(download.isSameOriginReleaseHost(host), false);
  assert.equal(download.resolveDownloadUrl(PROD_MAC_URL, host), PROD_MAC_URL);
  assert.equal(download.resolveDownloadUrl(QA_WIN_URL, host), QA_WIN_URL);
});

test("Unknown, empty, or missing hostnames fall back to GitHub Releases URLs unchanged", function () {
  ["localhost", "example.com", "", null, undefined].forEach(function (host) {
    assert.equal(download.isSameOriginReleaseHost(host), false);
    assert.equal(download.resolveDownloadUrl(PROD_MAC_URL, host), PROD_MAC_URL);
  });
});

test("Non-matching tags or non-release URLs are returned unchanged even on Azure hosts", function () {
  var host = "oneformareleasesprod.z7.web.core.windows.net";
  var otherTagUrl =
    "https://github.com/centific-cn/OneformaClient-releases/releases/download/legacy-v1.0.0/OneForma.dmg";
  var tagPageUrl =
    "https://github.com/centific-cn/OneformaClient-releases/releases/tag/latest-prod";

  assert.equal(download.resolveDownloadUrl(otherTagUrl, host), otherTagUrl);
  assert.equal(download.resolveDownloadUrl(tagPageUrl, host), tagPageUrl);

  var prodHost = "download.oneforma.com";
  assert.equal(download.resolveDownloadUrl(otherTagUrl, prodHost), otherTagUrl);
  assert.equal(download.resolveDownloadUrl(tagPageUrl, prodHost), tagPageUrl);
});

var fs = require("node:fs");
var path = require("node:path");

var GITHUB_DOWNLOADS =
  "https://github.com/centific-cn/OneformaClient-releases/releases/download/";
var SAME_ORIGIN_HOSTS = [
  "oneformareleasesprod.z7.web.core.windows.net",
  "oneforma-releases-gac9fmaafgexbug0.a01.azurefd.net",
  "download.oneforma.com",
];
var QA_API =
  "https://api.github.com/repos/centific-cn/OneformaClient-releases/releases/tags/latest-qa";
var QA_TAG_PAGE =
  "https://github.com/centific-cn/OneformaClient-releases/releases/tag/latest-qa";
var QA_MANIFEST = "/releases/latest-qa/latest-mac.yml";
var QA_DMG = "latest-qa/OneForma-modern-qa-0.1.28.dmg";
var QA_EXE = "latest-qa/OneForma-modern-qa-0.1.25.exe";
var QA_MANIFEST_TEXT =
  "version: 0.1.28\nfiles:\n  - url: OneForma-modern-qa-0.1.28.zip\n    size: 1\n" +
  "path: OneForma-modern-qa-0.1.28.zip\nsha512: abc==\n";
var QA_RELEASE = {
  assets: [
    "latest-qa/latest-mac.yml",
    "latest-qa/OneForma-modern-qa-0.1.24.exe.blockmap",
    QA_EXE,
    QA_DMG,
    "latest-qa/OneForma-modern-qa-0.1.28.zip",
  ].map(function (rel) {
    return { name: rel.split("/")[1], browser_download_url: GITHUB_DOWNLOADS + rel };
  }),
};

function fakeElement() {
  return {
    href: "",
    textContent: "",
    attributes: {},
    setAttribute: function (name, value) {
      this.attributes[name] = value;
    },
    removeAttribute: function (name) {
      delete this.attributes[name];
      if (name === "href") {
        this.href = "";
      }
    },
  };
}

// Runs initPage against a fake page. `routes` maps a URL to its body; any other
// URL is a 404, and `offline` makes every request reject.
async function loadPage(t, hostname, options, routes, offline) {
  var cards = {};
  ["mac", "windows"].forEach(function (platform) {
    cards[platform] = { button: fakeElement(), version: fakeElement() };
  });
  var requests = [];
  var originalFetch = global.fetch;
  t.after(function () {
    global.fetch = originalFetch;
    delete global.window;
    delete global.document;
  });
  global.window = { location: { hostname: hostname } };
  global.document = {
    querySelector: function (selector) {
      var card = cards[/data-platform="(\w+)"/.exec(selector)[1]];
      return {
        querySelector: function (inner) {
          return inner === "[data-download-button]" ? card.button : card.version;
        },
      };
    },
  };
  global.fetch = function (url) {
    requests.push(url);
    if (offline) {
      return Promise.reject(new Error("offline"));
    }
    var body = routes[url];
    return Promise.resolve({
      ok: body !== undefined,
      json: function () {
        return Promise.resolve(body);
      },
      text: function () {
        return Promise.resolve(body);
      },
    });
  };
  var modulePath = require.resolve("../docs/download.js");
  delete require.cache[modulePath];
  require(modulePath).initPage(options);
  await new Promise(function (resolve) {
    setTimeout(resolve, 10);
  });
  return { mac: cards.mac, windows: cards.windows, requests: requests };
}

var QA_OPTIONS = { releaseTag: "latest-qa" };

SAME_ORIGIN_HOSTS.forEach(function (host) {
  test("QA page on " + host + " resolves the .dmg from the same-origin manifest", async function (t) {
    var routes = {};
    routes[QA_MANIFEST] = QA_MANIFEST_TEXT;
    var page = await loadPage(t, host, QA_OPTIONS, routes);

    assert.equal(page.mac.button.href, "/releases/" + QA_DMG);
    assert.equal(page.mac.version.textContent, "0.1.28 · macOS 12+ · Universal");
  });

  test("QA page on " + host + " uses the same-origin .exe only when it exists", async function (t) {
    var routes = {};
    routes[QA_API] = QA_RELEASE;
    var missing = await loadPage(t, host, QA_OPTIONS, routes);
    assert.equal(missing.windows.button.href, GITHUB_DOWNLOADS + QA_EXE);
    assert.equal(missing.mac.button.href, "/releases/" + QA_DMG, "API fallback when the manifest is missing");

    routes["/releases/" + QA_EXE] = "";
    var mirrored = await loadPage(t, host, QA_OPTIONS, routes);
    assert.equal(mirrored.windows.button.href, "/releases/" + QA_EXE);
  });
});

test("QA page uses feed/latest-qa.json without calling the API once it is published", async function (t) {
  var routes = {
    "feed/latest-qa.json": {
      mac: { url: GITHUB_DOWNLOADS + QA_DMG },
      win: { url: GITHUB_DOWNLOADS + QA_EXE },
    },
  };
  var missingExe = await loadPage(t, "download.oneforma.com", QA_OPTIONS, routes);
  assert.equal(missingExe.mac.button.href, "/releases/" + QA_DMG);
  assert.equal(missingExe.windows.button.href, GITHUB_DOWNLOADS + QA_EXE);
  assert.deepEqual(missingExe.requests, ["feed/latest-qa.json", "/releases/" + QA_EXE]);

  routes["/releases/" + QA_EXE] = "";
  var mirroredExe = await loadPage(t, "download.oneforma.com", QA_OPTIONS, routes);
  assert.equal(mirroredExe.mac.button.href, "/releases/" + QA_DMG);
  assert.equal(mirroredExe.windows.button.href, "/releases/" + QA_EXE);
  assert.deepEqual(mirroredExe.requests, ["feed/latest-qa.json", "/releases/" + QA_EXE]);
});

test("QA page falls back to the latest-qa release page when nothing is reachable", async function (t) {
  for (var host of SAME_ORIGIN_HOSTS) {
    for (var offline of [true, false]) {
      var page = await loadPage(t, host, QA_OPTIONS, {}, offline);
      [page.mac, page.windows].forEach(function (card) {
        assert.equal(card.button.href, QA_TAG_PAGE);
        assert.equal(card.button.textContent, "VIEW RELEASES PAGE");
      });
    }
  }
});

test("Production page still reads only the latest-prod feed on every host", async function (t) {
  var routes = {
    "feed/latest-prod.json": { mac: { url: PROD_MAC_URL }, win: { url: PROD_WIN_URL } },
  };
  var expected = {
    "centific-cn.github.io": [PROD_MAC_URL, PROD_WIN_URL],
  };
  SAME_ORIGIN_HOSTS.forEach(function (host) {
    expected[host] = [
      "/releases/latest-prod/OneForma-modern-0.1.26.dmg",
      "/releases/latest-prod/OneForma-modern-0.1.25.exe",
    ];
  });
  for (var host of Object.keys(expected)) {
    var page = await loadPage(t, host, {}, routes);
    assert.deepEqual([page.mac.button.href, page.windows.button.href], expected[host]);
    assert.equal(page.mac.version.textContent, "0.1.26 · macOS 12+ · Universal");
    assert.deepEqual(page.requests, ["feed/latest-prod.json"]);
  }
});

test("qa.html is wired to latest-qa, pins no installer version, and keeps its existing links", function () {
  var html = fs.readFileSync(path.join(__dirname, "../docs/qa.html"), "utf8");
  assert.match(html, /initPage\(\{ releaseTag: "latest-qa" \}\)/);
  assert.match(html, /data-platform="mac"/);
  assert.match(html, /data-platform="windows"/);
  assert.ok(html.includes('href="qa/tester-walkthrough-0.1.6.html"'));
  assert.ok(html.includes('href="' + QA_TAG_PAGE + '"><code>latest-qa</code>'));
  assert.doesNotMatch(html, /OneForma-modern-[\w.-]*\d/);

  var index = fs.readFileSync(path.join(__dirname, "../docs/index.html"), "utf8");
  assert.doesNotMatch(index, /releaseTag/);
});
