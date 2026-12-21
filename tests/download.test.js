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
    "https://oneforma-releases-gac9fmaafgexbug0.a01.azurefd.net/releases/latest-prod/OneForma-modern-0.1.26.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(PROD_WIN_URL, "DOWNLOAD.ONEFORMA.COM"),
    PROD_WIN_URL
  );
});

test("download.oneforma.com routes macOS .dmg to Azure Front Door and keeps Windows .exe on GitHub Releases", function () {
  var host = "download.oneforma.com";
  assert.equal(download.isSameOriginReleaseHost(host), false);
  assert.equal(
    download.resolveDownloadUrl(PROD_MAC_URL, host),
    "https://oneforma-releases-gac9fmaafgexbug0.a01.azurefd.net/releases/latest-prod/OneForma-modern-0.1.26.dmg"
  );
  assert.equal(
    download.resolveDownloadUrl(QA_MAC_URL, host),
    "https://oneforma-releases-gac9fmaafgexbug0.a01.azurefd.net/releases/latest-qa/OneForma-modern-0.1.27-qa.dmg"
  );
  assert.equal(download.resolveDownloadUrl(PROD_WIN_URL, host), PROD_WIN_URL);
  assert.equal(download.resolveDownloadUrl(QA_WIN_URL, host), QA_WIN_URL);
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
  var zipUrl =
    "https://github.com/centific-cn/OneformaClient-releases/releases/download/latest-prod/OneForma-modern-0.1.26.zip";
  assert.equal(download.resolveDownloadUrl(otherTagUrl, prodHost), otherTagUrl);
  assert.equal(download.resolveDownloadUrl(tagPageUrl, prodHost), tagPageUrl);
  assert.equal(download.resolveDownloadUrl(zipUrl, prodHost), zipUrl);
});
