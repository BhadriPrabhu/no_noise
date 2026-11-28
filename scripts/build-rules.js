const fs = require("fs");
const path = require("path");

const LISTS = [
    {
        name: "ads",
        urls: [
            "https://easylist.to/easylist/easylist.txt",
            "https://easylist-downloads.adblockplus.org/indianlist.txt",
            "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=0"
        ],
        outFile: "ads.json",
        startId: 1,
        maxRules: 15000,
        extractCosmetic: true,
        extraRules: [
            {
                id: 19004,
                priority: 1,
                action: { type: "block" },
                condition: {
                    urlFilter: "||googleads.g.doubleclick.net^",
                    excludedInitiatorDomains: ["youtube.com"],
                    resourceTypes: ["xmlhttprequest", "script", "image", "sub_frame"]
                }
            },
            {
                id: 19005,
                priority: 1,
                action: { type: "block" },
                condition: {
                    urlFilter: "||colombiaonline.com^",
                    resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame"]
                }
            },
            {
                id: 19006,
                priority: 1,
                action: { type: "block" },
                condition: {
                    urlFilter: "||clmbtech.com^",
                    resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame"]
                }
            },
            {
                id: 19007,
                priority: 2,
                action: { type: "block" },
                condition: {
                    urlFilter: "||spotify.com/ads/",
                    resourceTypes: ["xmlhttprequest", "script", "image", "media", "other"]
                }
            },
            {
                id: 19008,
                priority: 2,
                action: { type: "block" },
                condition: {
                    urlFilter: "||spotify.com/ad-logic/",
                    resourceTypes: ["xmlhttprequest", "script", "media", "other"]
                }
            },
            {
                id: 19009,
                priority: 2,
                action: { type: "block" },
                condition: {
                    urlFilter: "||adeventtracker.spotify.com^",
                    resourceTypes: ["xmlhttprequest", "ping", "script", "other"]
                }
            },
            {
                id: 19010,
                priority: 2,
                action: { type: "block" },
                condition: {
                    urlFilter: "||gabo-receiver-service.spotify.com^",
                    resourceTypes: ["xmlhttprequest", "ping", "other"]
                }
            },
            {
                id: 19011,
                priority: 2,
                action: { type: "block" },
                condition: {
                    urlFilter: "||audio-ak-spotify-com.akamaized.net/ad/",
                    resourceTypes: ["media", "xmlhttprequest", "other"]
                }
            },
            {
                id: 19012,
                priority: 2,
                action: { type: "block" },
                condition: {
                    urlFilter: "||heads-fa.spotify.com/ad/",
                    resourceTypes: ["media", "xmlhttprequest", "other"]
                }
            },
            {
                id: 19013,
                priority: 2,
                action: { type: "block" },
                condition: {
                    urlFilter: "||spclient.wg.spotify.com/melody/v1/time",
                    resourceTypes: ["xmlhttprequest", "other"]
                }
            }
        ]
    },
    {
        name: "trackers",
        urls: ["https://easylist.to/easylist/easyprivacy.txt"],
        outFile: "trackers.json",
        startId: 20001,
        maxRules: 8000,
        extractCosmetic: false,
        extraRules: []
    },
    {
        name: "annoyances",
        urls: [
            "https://easylist.to/easylist/fanboy-annoyance.txt",
            "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/annoyances-others.txt"
        ],
        outFile: "annoyances.json",
        startId: 30001,
        maxRules: 5000,
        extractCosmetic: true,
        extraRules: []
    }
];

const YOUTUBE_FIX_URLS = [
    "https://filters.adtidy.org/extension/chromium/filters/2.txt",
    "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/quick-fixes.txt"
];

const cosmeticMap = {};

function addCosmeticRule(line) {
    if (line.includes("#@#")) return;
    const idx = line.indexOf("##");
    if (idx <= 0) return;

    const domainsPart = line.slice(0, idx);
    const selector = line.slice(idx + 2).trim();

    if (
        !selector ||
        selector.startsWith("+js(") ||
        selector.includes(":-abp-") ||
        selector.includes(":has-text") ||
        selector.includes(":upward") ||
        selector.includes(":style(") ||
        selector.includes(":xpath(")
    ) {
        return;
    }

    const domains = domainsPart.split(",");
    for (const d of domains) {
        const domain = d.trim().toLowerCase();
        if (!domain || domain.startsWith("~")) continue;
        if (!cosmeticMap[domain]) cosmeticMap[domain] = new Set();
        cosmeticMap[domain].add(selector);
    }
}

async function buildList({ name, urls, outFile, startId, maxRules, extractCosmetic, extraRules }) {
    const rules = [...extraRules];
    const seen = new Set(extraRules.map((r) => r.condition.urlFilter));
    let id = startId;

    for (const url of urls) {
        console.log(`Fetching ${name} from ${url}...`);
        const res = await fetch(url);
        const text = await res.text();
        const lines = text.split("\n");

        for (const raw of lines) {
            let line = raw.trim();
            if (!line || line.startsWith("!") || line.startsWith("@@")) continue;

            if (line.includes("##")) {
                if (extractCosmetic) addCosmeticRule(line);
                continue;
            }
            if (line.includes("#")) continue;

            let isThirdParty = false;
            if (line.includes("$")) {
                const [pattern, options] = line.split("$");
                if (options.includes("domain=") || options.includes("redirect=") || options.includes("csp=")) {
                    continue;
                }
                isThirdParty = options.includes("third-party");
                line = pattern;
            }

            if (
                rules.length < maxRules &&
                /^\|\|[a-z0-9.-]+(\/[a-z0-9._/-]*)?\^?$/i.test(line) &&
                !seen.has(line)
            ) {
                seen.add(line);
                const condition = {
                    urlFilter: line,
                    excludedInitiatorDomains: ["youtube.com"],
                    resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "ping"]
                };
                if (isThirdParty) condition.domainType = "thirdParty";

                rules.push({
                    id: id++,
                    priority: 1,
                    action: { type: "block" },
                    condition
                });
            }
        }
    }

    const outPath = path.join(__dirname, "..", "rules", outFile);
    fs.writeFileSync(outPath, JSON.stringify(rules, null, 2));
    console.log(`Generated ${rules.length} rules in rules/${outFile}`);
}

function parseAdgScriptletRule(adgRule) {
    const match = adgRule.match(/#%#\/\/scriptlet\((.+)\)$/);
    if (!match) return null;

    const rawArgs = [];
    const argRegex = /'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)"/g;
    let m;
    while ((m = argRegex.exec(match[1])) !== null) {
        const val = (m[1] !== undefined ? m[1] : m[2]).replace(/\\(['"])/g, "$1");
        rawArgs.push(val);
    }
    if (rawArgs.length === 0) return null;

    return { name: rawArgs[0], args: rawArgs.slice(1) };
}

async function buildYouTubeScriptlets() {
    const scriptletsPkg = await import("@adguard/scriptlets");
    const convertersPkg = await import("@adguard/scriptlets/converters");

    const scriptlets = scriptletsPkg.scriptlets || scriptletsPkg.default?.scriptlets || scriptletsPkg.default;
    const convertUboToAdg = convertersPkg.convertUboToAdg || convertersPkg.default?.convertUboToAdg;

    const compiledChunks = [];
    const seenRules = new Set();

    for (const url of YOUTUBE_FIX_URLS) {
        console.log(`Fetching YouTube scriptlets from ${url}...`);
        const res = await fetch(url);
        const text = await res.text();
        const lines = text.split("\n");

        let skipBlock = false;
        for (const raw of lines) {
            const line = raw.trim();

            if (line.startsWith("!#if")) {
                if (line.includes("env_firefox") || line.includes("!env_mv3")) {
                    skipBlock = true;
                }
                continue;
            }
            if (line.startsWith("!#endif")) {
                skipBlock = false;
                continue;
            }
            if (skipBlock || !line || line.startsWith("!")) continue;
            if (line.includes("#@%#") || line.includes("#@#")) continue;

            const isAdg = line.includes("#%#//scriptlet(");
            const isUbo = line.includes("##+js(");
            if (!isAdg && !isUbo) continue;

            const splitToken = isAdg ? "#%#//scriptlet(" : "##+js(";
            const domainsPart = line.slice(0, line.indexOf(splitToken)).toLowerCase();
            const domains = domainsPart.split(",").map((d) => d.trim());
            const targetsYouTube =
                domains.includes("youtube.com") || domains.includes("www.youtube.com");

            if (!targetsYouTube || seenRules.has(line)) continue;
            seenRules.add(line);

            try {
                const adgRules = isAdg ? [line] : convertUboToAdg(line);
                for (const adgRule of adgRules) {
                    const parsed = parseAdgScriptletRule(adgRule);
                    if (!parsed) continue;

                    const source = {
                        name: parsed.name,
                        args: parsed.args,
                        engine: "extension",
                        version: "1.0.0"
                    };
                    const code = scriptlets.invoke
                        ? scriptlets.invoke(source)
                        : scriptlets.getScriptletCode(source);

                    if (code) {
                        compiledChunks.push(
                            `// Source: ${line.replace(/\*\//g, "")}\ntry {\n${code}\n} catch {}`
                        );
                    }
                }
            } catch {
                // Skip rules unsupported in MV3
            }
        }
    }

    const bundle = [
        "// Auto-generated by scripts/build-rules.js — do not edit manually.",
        "(() => {",
        '  if (document.documentElement?.dataset?.nonoiseYt === "0") return;',
        ...compiledChunks,
        "})();"
    ].join("\n\n");

    const outPath = path.join(__dirname, "..", "src", "content", "youtube-scriptlets.js");
    fs.writeFileSync(outPath, bundle);
    console.log(`Compiled ${compiledChunks.length} YouTube scriptlets into src/content/youtube-scriptlets.js`);
}

async function buildAll() {
    const ytOnly = process.argv.includes("--yt-only");

    if (!ytOnly) {
        for (const list of LISTS) {
            await buildList(list);
        }

        const cosmeticJson = {};
        let domainCount = 0;
        for (const [domain, set] of Object.entries(cosmeticMap)) {
            cosmeticJson[domain] = Array.from(set);
            domainCount++;
        }

        const cosmeticPath = path.join(__dirname, "..", "rules", "cosmetic-rules.json");
        fs.writeFileSync(cosmeticPath, JSON.stringify(cosmeticJson));
        console.log(`Generated cosmetic rules for ${domainCount} domains in rules/cosmetic-rules.json`);
    }

    await buildYouTubeScriptlets();
}

buildAll();