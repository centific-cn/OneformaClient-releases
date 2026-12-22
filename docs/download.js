(function () {
  var RELEASES_REPO = "centific-cn/OneformaClient-releases";
  var ALLOWED_PREFIX = "https://github.com/" + RELEASES_REPO + "/releases/download/";
  // Hostnames that serve release binaries from same-origin /releases/<tag>/<file>.
  // During Step 4 DNS cutover, add "download.oneforma.com" to this list to switch
  // it to same-origin relative paths.
  var SAME_ORIGIN_RELEASE_HOSTS = [
    "oneformareleasesprod.z7.web.core.windows.net",
    "oneforma-releases-gac9fmaafgexbug0.a01.azurefd.net",
  ];
  var SAME_ORIGIN_RELEASE_TAGS = ["latest-prod/", "latest-qa/"];
  // download.oneforma.com is still served by GitHub Pages (no /releases/ directory),
  // so macOS installers (.dmg) there are linked to Azure Front Door by absolute URL.
  // Windows installers (.exe) stay on GitHub Releases until the Windows cutover.
  var FRONT_DOOR_MAC_DOWNLOAD_HOSTS = ["download.oneforma.com"];
  var FRONT_DOOR_RELEASES_BASE =
    "https://oneforma-releases-gac9fmaafgexbug0.a01.azurefd.net/releases/";
  // Default release. qa.html opts into "latest-qa" through initPage({ releaseTag }).
  var RELEASE_TAG = "latest-prod";
  var releaseRequests = {};

  function getCurrentHostname() {
    if (typeof window !== "undefined" && window.location && window.location.hostname) {
      return window.location.hostname;
    }
    return "";
  }

  function isSameOriginReleaseHost(hostname) {
    var host = String(hostname !== undefined ? hostname : getCurrentHostname()).toLowerCase();
    if (!host) {
      return false;
    }
    return SAME_ORIGIN_RELEASE_HOSTS.some(function (allowed) {
      return allowed.toLowerCase() === host;
    });
  }

  function isFrontDoorMacDownloadHost(hostname) {
    var host = String(hostname !== undefined ? hostname : getCurrentHostname()).toLowerCase();
    return FRONT_DOOR_MAC_DOWNLOAD_HOSTS.some(function (allowed) {
      return allowed.toLowerCase() === host;
    });
  }

  function resolveDownloadUrl(url, hostname) {
    if (!url || typeof url !== "string") {
      return url;
    }
    var sameOrigin = isSameOriginReleaseHost(hostname);
    var frontDoorMac = !sameOrigin && isFrontDoorMacDownloadHost(hostname);
    if (!sameOrigin && !frontDoorMac) {
      return url;
    }
    if (url.indexOf(ALLOWED_PREFIX) !== 0) {
      return url;
    }
    var relPath = url.slice(ALLOWED_PREFIX.length);
    var isSupportedTag = SAME_ORIGIN_RELEASE_TAGS.some(function (prefix) {
      return relPath.indexOf(prefix) === 0;
    });
    if (!isSupportedTag) {
      return url;
    }
    if (sameOrigin) {
      return "/releases/" + relPath;
    }
    return /\.dmg$/i.test(relPath) ? FRONT_DOOR_RELEASES_BASE + relPath : url;
  }

  function versionFromAssetName(name) {
    var match = /OneForma-modern-(?:qa-)?(.+)\.(dmg|exe)/i.exec(name || "");
    return match ? match[1] : "";
  }

  // Both cards share one request: the anonymous API quota is 60 req/h per IP.
  function fetchRelease(tag) {
    if (!releaseRequests[tag]) {
      releaseRequests[tag] = fetch(
        "https://api.github.com/repos/" + RELEASES_REPO + "/releases/tags/" + tag,
        { headers: { Accept: "application/vnd.github+json" } }
      ).then(function (res) {
        return res.ok ? res.json() : null;
      });
    }
    return releaseRequests[tag];
  }

  // latest-mac.yml names only the updater .zip; the .dmg is published beside it
  // under the same base name.
  function macAssetFromManifest(text, tag) {
    var match = /^path:\s*['"]?(OneForma-modern-[\w.-]+)\.zip['"]?\s*$/m.exec(text || "");
    return match ? { url: ALLOWED_PREFIX + tag + "/" + match[1] + ".dmg" } : null;
  }

  // Same-origin hosts only: Front Door sends no CORS header, so
  // download.oneforma.com cannot read this manifest and uses the GitHub API.
  function fetchMacManifestAsset(tag) {
    return fetch("/releases/" + tag + "/latest-mac.yml")
      .then(function (res) {
        return res.ok ? res.text() : "";
      })
      .then(function (text) {
        return macAssetFromManifest(text, tag);
      })
      .catch(function () {
        return null;
      });
  }

  // Non-production .exe files may not be mirrored to Azure, so keep the GitHub
  // link until the same-origin copy is confirmed.
  function setDownloadHref(button, url, tag) {
    var resolved = resolveDownloadUrl(url);
    if (tag === RELEASE_TAG || resolved === url || !/\.exe$/i.test(url)) {
      button.href = resolved;
      return;
    }
    button.href = url;
    fetch(resolved, { method: "HEAD" })
      .then(function (res) {
        if (res.ok) {
          button.href = resolved;
        }
      })
      .catch(function () {});
  }

  function pickAsset(assets, ext) {
    if (!assets) {
      return null;
    }
    return assets.find(function (asset) {
      return (
        asset.name &&
        asset.name.toLowerCase().endsWith(ext) &&
        asset.browser_download_url &&
        asset.browser_download_url.indexOf(ALLOWED_PREFIX) === 0
      );
    });
  }

  // Primary data source is the same-origin static feed (docs/feed/<tag>.json,
  // committed by the publish job; only latest-prod has one today) — api.github.com is anonymous 60 req/h per IP
  // and chronically rate-limited on shared/CN egress, which silently left the
  // buttons on their fallback tag-page href. The API below stays as fallback.
  function wireCard(platform, feedAsset, releaseTag) {
    var tag = releaseTag || RELEASE_TAG;
    var card = document.querySelector('.system-download-card[data-platform="' + platform + '"]');
    if (!card) {
      return;
    }
    var button = card.querySelector("[data-download-button]");
    var versionEl = card.querySelector("[data-version-line]");
    var fallback = "https://github.com/" + RELEASES_REPO + "/releases/tag/" + tag;
    var platformLabel = platform === "mac" ? "macOS 12+ · Universal" : "Windows 10/11 · 64-bit";

    if (
      feedAsset &&
      feedAsset.url &&
      feedAsset.url.indexOf(ALLOWED_PREFIX) === 0
    ) {
      if (versionEl) {
        versionEl.textContent = (versionFromAssetName(feedAsset.url) || "") + " · " + platformLabel;
      }
      if (button) {
        setDownloadHref(button, feedAsset.url, tag);
        button.removeAttribute("aria-disabled");
      }
      return;
    }

    if (versionEl) {
      versionEl.textContent = "Loading… · " + platformLabel;
    }
    if (button) {
      button.href = fallback;
      button.removeAttribute("aria-disabled");
    }

    fetchRelease(tag)
      .then(function (data) {
        if (!data) {
          // API unreachable (rate limit / network): say so instead of leaving
          // the card on an eternal "Loading…" with a silent tag-page fallback.
          if (versionEl) {
            versionEl.textContent = "Can't check the version — use the button · " + platformLabel;
          }
          if (button) {
            button.textContent = "VIEW RELEASES PAGE";
          }
          return;
        }
        var ext = platform === "mac" ? ".dmg" : ".exe";
        var asset = pickAsset(data.assets, ext);
        if (!asset) {
          // Tag exists but carries nothing for this platform (e.g. prod
          // Windows before the signing gate opens): no dead button.
          if (versionEl) {
            versionEl.textContent = "Not available yet · " + platformLabel;
          }
          if (button) {
            button.removeAttribute("href");
            button.setAttribute("aria-disabled", "true");
          }
          return;
        }
        var version = versionFromAssetName(asset.name);
        if (versionEl) {
          versionEl.textContent = (version ? version + " · " : "") + platformLabel;
        }
        if (button) {
          setDownloadHref(button, asset.browser_download_url, tag);
        }
      })
      .catch(function () {
        if (versionEl) {
          versionEl.textContent = "Can't check the version — use the button · " + platformLabel;
        }
        if (button) {
          button.textContent = "VIEW RELEASES PAGE";
          button.href = fallback;
        }
      });
  }

  function wireVisibleCards(releaseTag) {
    var tag = releaseTag || RELEASE_TAG;
    fetch("feed/" + tag + ".json")
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .catch(function () {
        return null;
      })
      .then(function (feed) {
        ["mac", "windows"].forEach(function (platform) {
          if (!document.querySelector('.system-download-card[data-platform="' + platform + '"]')) {
            return;
          }
          var feedAsset = feed && feed[platform === "mac" ? "mac" : "win"];
          if (!feedAsset && platform === "mac" && tag !== RELEASE_TAG && isSameOriginReleaseHost()) {
            fetchMacManifestAsset(tag).then(function (manifestAsset) {
              wireCard(platform, manifestAsset, tag);
            });
            return;
          }
          wireCard(platform, feedAsset || null, tag);
        });
      });
  }

  function activateSetupGuide(platform) {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-setup-tab]"));
    var panels = Array.prototype.slice.call(
      document.querySelectorAll("[data-setup-guide-panel]")
    );
    tabs.forEach(function (tab) {
      var active = tab.getAttribute("data-setup-tab") === platform;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    panels.forEach(function (panel) {
      var active = panel.getAttribute("data-setup-guide-panel") === platform;
      panel.classList.toggle("is-active", active);
    });
  }

  function initSetupGuideTabs(defaultPlatform) {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-setup-tab]"));
    if (!tabs.length) {
      return;
    }
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var target = tab.getAttribute("data-setup-tab");
        if (target) {
          activateSetupGuide(target);
        }
      });
    });
    activateSetupGuide(defaultPlatform || "mac");
  }

  function initPage(options) {
    options = options || {};
    wireVisibleCards(options.releaseTag);
    if (options.setupTab) {
      initSetupGuideTabs(options.setupTab);
    }
  }

  var api = {
    SAME_ORIGIN_RELEASE_HOSTS: SAME_ORIGIN_RELEASE_HOSTS,
    isSameOriginReleaseHost: isSameOriginReleaseHost,
    resolveDownloadUrl: resolveDownloadUrl,
    wireCard: wireCard,
    initSetupGuideTabs: initSetupGuideTabs,
    activateSetupGuide: activateSetupGuide,
    initPage: initPage,
  };

  if (typeof window !== "undefined") {
    window.OneformaDownload = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
