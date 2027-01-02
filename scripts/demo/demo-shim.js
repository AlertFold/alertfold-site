// Static demo fetch shim for demo.alertfold.com.
// Intercepts Alertfold web UI API calls (/api/v1/* and /playground/*), serves data from
// /demo-data.json, and keeps interactive actions (acknowledge, silence) in memory. It answers
// as the server does: scripts/demo/check.mjs compares the answers with the types of the UI.
import { preview } from './demo-playground.js';

(function () {
  var DATA_URL = '/demo-data.json';
  var MODULE_KINDS = { crowdsec: true, fail2ban: true };
  var SEVERITY_RANK = { critical: 3, warning: 2, info: 1 };
  // How the server cuts its lists.
  var MAX_ROWS = 200;
  var MAX_INCIDENTS = 500;
  var MAX_SPANS = 5000;
  var MAX_RELATIVES = 5;
  var MAX_FINDINGS = 5;
  var MANY_NEIGHBORS = 3;
  var NEARBY = 30 * 60_000;
  var LONGEST_SILENCE = 31 * 24 * 3600;
  // The pages say that the demo starts over every 30 minutes.
  var ROUND = 30 * 60_000;
  var TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;

  var originalFetch = window.fetch.bind(window);
  var statePromise = null;
  var startedAt = 0;

  /** The data as if it had just been made: it is built once a day, and nothing may look old. */
  function readFresh(text) {
    var late = Date.now() - Date.parse(JSON.parse(text).generated_at);
    return JSON.parse(text, function (_, value) {
      return typeof value === 'string' && TIME.test(value) ? new Date(Date.parse(value) + late).toISOString() : value;
    });
  }

  /** Each attack is an alert too, with a page of its own. */
  function incidentOfAttack(a) {
    var isBan = a.tool === 'fail2ban';
    var was = { blocked: 'was banned', simulated: 'would have been banned', allowed: 'was not blocked' }[a.outcome];
    var hours = a.hours === null ? 'for good' : a.hours + 'h';
    var about = [{ kind: 'address', value: a.address }];
    if (a.target.endsWith('.example.com')) about.unshift({ kind: 'site', value: a.target });
    else about.unshift({ kind: 'server', value: a.server });
    return {
      id: a.id,
      source: a.tool,
      status: 'notice',
      nature: 'security',
      severity: a.outcome === 'allowed' ? 'warning' : 'info',
      title: a.address + ' ' + was + ': ' + a.rule + (isBan ? ' on ' + a.server : ''),
      summary: isBan
        ? 'Failures: ' + a.events + '\nDuration: ' + hours
        : 'Events: ' + a.events + (a.outcome === 'allowed' ? '' : '\nDuration: ' + hours) + '\nFrom: ' + a.country + ', ' + a.network,
      service: isBan ? a.rule : a.target.split(' ')[0],
      labels: isBan
        ? { bantime: String(a.hours === null ? -1 : a.hours * 3600), failures: String(a.events), host: a.server, ip: a.address, jail: a.rule }
        : { country: a.country, events: String(a.events), ip: a.address, network: a.network, outcome: a.outcome, scenario: 'crowdsecurity/' + a.rule },
      links: [],
      about: about,
      count: 1,
      episode: 1,
      recurring_since: a.at,
      first_seen: a.at,
      last_seen: a.at,
      resolved_at: null,
      returned_as: null,
      acknowledged_by: null,
      silenced: null,
    };
  }

  function loadState() {
    if (!statePromise || Date.now() - startedAt > ROUND) {
      startedAt = Date.now();
      statePromise = originalFetch(DATA_URL, { cache: 'no-cache' })
        .then(function (res) {
          if (!res.ok) throw new Error('Failed to load demo data: ' + res.status);
          return res.text();
        })
        .then(function (text) {
          var raw = readFresh(text);
          var byId = new Map();
          var sourceKinds = new Map();
          raw.sources.forEach(function (s) {
            sourceKinds.set(s.name, s.kind);
          });
          raw.attacks.forEach(function (a) {
            var inc = incidentOfAttack(a);
            a.title = inc.title;
            raw.incidents.push(inc);
            raw.changesById[a.id] = [{ kind: 'opened', at: a.at, last_at: a.at, count: 1, severity: inc.severity, author: null }];
          });
          raw.incidents.forEach(function (inc) {
            byId.set(inc.id, inc);
          });
          return { raw: raw, byId: byId, sourceKinds: sourceKinds, nowMs: Date.now() };
        })
        .catch(function (err) {
          statePromise = null;
          throw err;
        });
    }
    return statePromise.then(function (state) {
      state.nowMs = Date.now();
      endSilences(state);
      return state;
    });
  }

  function endSilences(state) {
    state.raw.incidents.forEach(function (inc) {
      if (!inc.silenced || !inc.silenced.until || Date.parse(inc.silenced.until) > state.nowMs) return;
      var at = inc.silenced.until;
      inc.silenced = null;
      state.raw.changesById[inc.id].push({ kind: 'silence_ended', at: at, last_at: at, count: 1, severity: inc.severity, author: null });
    });
  }

  function jsonResponse(body, status) {
    return new Response(JSON.stringify(body), {
      status: status || 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  function textResponse(body, status) {
    return new Response(body, {
      status: status || 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  function parseBool(value) {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return undefined;
  }

  function parseIntParam(value, fallback) {
    if (value === null || value === undefined || value === '') return fallback;
    var n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : fallback;
  }

  function isModuleSource(state, sourceName) {
    var kind = state.sourceKinds.get(sourceName);
    return Boolean(kind && MODULE_KINDS[kind]);
  }

  function subjectsOf(inc, kinds) {
    var out = [];
    for (var i = 0; i < inc.about.length; i += 1) {
      var s = inc.about[i];
      if (kinds.indexOf(s.kind) >= 0 && out.indexOf(s.value) < 0) out.push(s.value);
    }
    return out;
  }

  /** The websites and apps of an alert: what it is about, its service and its labels. */
  function appsOf(inc) {
    var names = subjectsOf(inc, ['site', 'repository', 'image']);
    [inc.service, inc.labels.app, inc.labels.application, inc.labels['app.kubernetes.io/name']].forEach(function (name) {
      if (name && names.indexOf(name) < 0) names.push(name);
    });
    return names;
  }

  function filterIncidents(state, params, forcedOpen) {
    var status = params.get('status') || undefined;
    var nature = params.get('nature') || undefined;
    var severity = params.get('severity') || undefined;
    var source = params.get('source') || undefined;
    var server = params.get('server') || undefined;
    var software = params.get('software') || undefined;
    var app = params.get('app') || undefined;
    var acknowledged = parseBool(params.get('acknowledged'));
    var silenced = parseBool(params.get('silenced'));
    var general = parseBool(params.get('general')) === true;

    return state.raw.incidents.filter(function (inc) {
      if (forcedOpen === true && inc.status !== 'open') return false;
      if (forcedOpen === false && inc.status === 'open') return false;
      if (general && !source && isModuleSource(state, inc.source)) return false;
      if (status && inc.status !== status) return false;
      if (nature && inc.nature !== nature) return false;
      if (severity && inc.severity !== severity) return false;
      if (source && inc.source !== source) return false;
      if (acknowledged !== undefined && Boolean(inc.acknowledged_by) !== acknowledged) return false;
      if (silenced !== undefined && Boolean(inc.silenced) !== silenced) return false;
      if (server && subjectsOf(inc, ['server']).indexOf(server) < 0) return false;
      if (software && subjectsOf(inc, ['image', 'repository']).indexOf(software) < 0) return false;
      if (app && appsOf(inc).indexOf(app) < 0) return false;
      return true;
    });
  }

  function whenOf(inc) {
    return Date.parse(inc.status === 'open' ? inc.first_seen : inc.resolved_at || inc.last_seen);
  }

  /** By what is asked, and then the worst first if they are open, and the latest. */
  function sortIncidents(list, open, sort, descending) {
    var dir = descending ? -1 : 1;
    var compare = function (a, b) {
      return a < b ? -1 : a > b ? 1 : 0;
    };
    var worth = {
      severity: function (inc) { return SEVERITY_RANK[inc.severity]; },
      nature: function (inc) { return inc.nature; },
      source: function (inc) { return inc.source; },
      count: function (inc) { return inc.count; },
      when: whenOf,
      handled: function (inc) { return inc.acknowledged_by || inc.silenced ? 1 : 0; },
    }[sort];
    return list.slice().sort(function (a, b) {
      return (
        (worth ? compare(worth(a), worth(b)) * dir : 0) ||
        (open ? SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] : 0) ||
        Date.parse(b.last_seen) - Date.parse(a.last_seen) ||
        b.id - a.id
      );
    });
  }

  function toRow(inc) {
    return {
      id: inc.id,
      source: inc.source,
      status: inc.status,
      nature: inc.nature,
      severity: inc.severity,
      title: inc.title,
      summary: Array.from(inc.summary).slice(0, 300).join(''),
      service: inc.service,
      count: inc.count,
      first_seen: inc.first_seen,
      last_seen: inc.last_seen,
      resolved_at: inc.resolved_at,
      returned_as: inc.returned_as,
      acknowledged_by: inc.acknowledged_by,
      silenced: inc.silenced,
    };
  }

  function computeTallies(state) {
    var map = new Map();
    state.raw.incidents.forEach(function (inc) {
      var ack = Boolean(inc.acknowledged_by);
      var sil = Boolean(inc.silenced);
      var key = [inc.status, inc.nature, inc.severity, inc.source, ack, sil].join('|');
      var entry = map.get(key);
      if (entry) entry.count += 1;
      else {
        map.set(key, {
          status: inc.status,
          nature: inc.nature,
          severity: inc.severity,
          source: inc.source,
          acknowledged: ack,
          silenced: sil,
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }

  function computeAlertTallies(state) {
    var map = new Map();
    state.raw.incidents.forEach(function (inc) {
      var byName = function (a, b) {
        return a.localeCompare(b);
      };
      var servers = subjectsOf(inc, ['server']).sort(byName);
      var software = subjectsOf(inc, ['image', 'repository']).sort(byName);
      var app = appsOf(inc).sort(byName);
      var ack = Boolean(inc.acknowledged_by);
      var sil = Boolean(inc.silenced);
      var key = [
        inc.status,
        inc.nature,
        inc.severity,
        inc.source,
        ack,
        sil,
        servers.join(','),
        software.join(','),
        app.join(','),
      ].join('|');
      var entry = map.get(key);
      if (entry) entry.count += 1;
      else {
        map.set(key, {
          server: servers,
          software: software,
          app: app,
          status: inc.status,
          nature: inc.nature,
          severity: inc.severity,
          source: inc.source,
          acknowledged: ack,
          silenced: sil,
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }

  function getOverview(state) {
    return {
      tallies: computeTallies(state),
      sources: state.raw.sources,
      destinations: state.raw.destinations.map(function (d) {
        return { name: d.name, waiting: d.waiting, error: d.error, links: d.links };
      }),
      retention_days: state.raw.retention_days,
      websites: true,
      places: state.raw.places,
      demo: true,
    };
  }

  function relatedFor(state, inc) {
    var same = [];
    var nearby = [];
    var startMs = Date.parse(inc.first_seen);
    var endMs = inc.status === 'open' ? Infinity : Date.parse(inc.resolved_at || inc.first_seen);
    var isAttack = subjectsOf(inc, ['address']).length > 0;

    state.raw.incidents.forEach(function (other) {
      // Earlier times of this alert are in its history, not here.
      if (other.id === inc.id) return;
      if (!isAttack && other.source === inc.source && other.service === inc.service && other.title === inc.title) return;
      var shared = other.about.filter(function (s) {
        return inc.about.some(function (m) {
          return m.kind === s.kind && m.value === s.value;
        });
      });
      if (shared.length === 0) return;
      var otherIsAttack = subjectsOf(other, ['address']).length > 0;
      var exact = shared.filter(function (s) {
        return isAttack ? s.kind === 'address' : s.kind !== 'server' && !otherIsAttack;
      });
      var relative = {
        id: other.id,
        source: other.source,
        status: other.status,
        severity: other.severity,
        title: other.title,
        first_seen: other.first_seen,
        shared: exact.length > 0 ? exact : shared,
      };
      if (exact.length > 0) {
        same.push(relative);
        return;
      }
      if (isAttack || otherIsAttack) return;
      var otherEndMs = other.status === 'open' ? Infinity : Date.parse(other.resolved_at || other.first_seen);
      if (Date.parse(other.first_seen) <= endMs + NEARBY && otherEndMs >= startMs - NEARBY) nearby.push(relative);
    });

    var some = function (list) {
      list.sort(function (a, b) {
        return (
          Number(b.status === 'open') - Number(a.status === 'open') ||
          Date.parse(b.first_seen) - Date.parse(a.first_seen) ||
          b.id - a.id
        );
      });
      return { total: list.length, some: list.slice(0, MAX_RELATIVES) };
    };
    return { same: some(same), nearby: some(nearby) };
  }

  function incidentPage(state, id) {
    var inc = state.byId.get(id);
    if (!inc) return null;
    return {
      incident: inc,
      changes: state.raw.changesById[id] || [],
      copies: inc.status === 'open' ? state.raw.copiesById[id] || [] : [],
      related: relatedFor(state, inc),
    };
  }

  /** What is wrong with an action, as the server says it. */
  function refuseAction(body) {
    if (['acknowledge', 'release', 'silence', 'unsilence'].indexOf(body && body.action) < 0) return 'unknown action';
    var seconds = body.seconds;
    if (body.action === 'silence' && seconds !== null && seconds !== undefined && !(seconds >= 1 && seconds <= LONGEST_SILENCE)) {
      return 'a silence is from a second to 31 days, or until it ends';
    }
    return null;
  }

  /** One action for many leaves those that are already so: a silence keeps its time. */
  function isAlready(inc, action) {
    if (action === 'acknowledge') return Boolean(inc.acknowledged_by);
    if (action === 'release') return !inc.acknowledged_by;
    return action === 'silence' ? Boolean(inc.silenced) : !inc.silenced;
  }

  function applyAction(state, inc, body) {
    var nowIso = new Date(state.nowMs).toISOString();
    var kind = { acknowledge: 'acknowledged', release: 'released', silence: 'silenced', unsilence: 'unsilenced' }[body.action];
    if (body.action === 'acknowledge') inc.acknowledged_by = 'You';
    if (body.action === 'release') inc.acknowledged_by = null;
    if (body.action === 'silence') {
      inc.silenced = { by: 'You', until: body.seconds ? new Date(state.nowMs + body.seconds * 1000).toISOString() : null };
    }
    if (body.action === 'unsilence') inc.silenced = null;
    state.raw.changesById[inc.id].push({ kind: kind, at: nowIso, last_at: nowIso, count: 1, severity: inc.severity, author: 'You' });
  }

  function getHistory(state, params) {
    var days = Math.max(1, parseIntParam(params.get('days'), 1));
    var toMs = state.nowMs;
    var fromMs = toMs - days * 86400_000;
    var matched = filterIncidents(state, params, undefined);
    var spans = [];
    matched.forEach(function (inc) {
      var startMs = Date.parse(inc.first_seen);
      var endMs = inc.status === 'notice' ? startMs : inc.resolved_at ? Date.parse(inc.resolved_at) : toMs;
      if (endMs < fromMs || startMs > toMs) return;
      spans.push({
        id: inc.id,
        source: inc.source,
        service: inc.service,
        title: inc.title,
        status: inc.status,
        nature: inc.nature,
        severity: inc.severity,
        count: inc.count,
        start: inc.first_seen,
        end: inc.status === 'notice' || inc.status === 'open' ? null : inc.resolved_at,
        quiet: Boolean(inc.resolved_at) && Date.parse(inc.resolved_at) > Date.parse(inc.last_seen),
      });
    });
    spans.sort(function (a, b) {
      return (
        Number(b.status === 'open') - Number(a.status === 'open') || Date.parse(b.start) - Date.parse(a.start) || b.id - a.id
      );
    });
    var truncated = spans.length > MAX_SPANS;
    return {
      from: new Date(fromMs).toISOString(),
      to: new Date(toMs).toISOString(),
      spans: spans.slice(0, MAX_SPANS),
      truncated: truncated,
    };
  }

  function getSoftware(state) {
    var things = new Map();
    var flawsMap = new Map();
    var updated = [];
    var fromMs = state.nowMs - 30 * 86400_000;

    function ensure(kind, value) {
      var key = kind + ':' + value;
      var t = things.get(key);
      if (!t) {
        t = {
          subject: { kind: kind, value: value },
          servers: [],
          made: [],
          problems: [],
          updates: [],
          to_do: false,
          needs_somebody: false,
        };
        things.set(key, t);
      }
      return t;
    }

    state.raw.incidents.forEach(function (inc) {
      var kind = state.sourceKinds.get(inc.source);
      if (kind !== 'trivy' && kind !== 'github' && kind !== 'diun' && kind !== 'watchtower') return;
      var images = subjectsOf(inc, ['image']);
      var repos = subjectsOf(inc, ['repository']);
      var servers = subjectsOf(inc, ['server']);
      var advisories = subjectsOf(inc, ['advisory']);
      var fixable = Boolean(inc.labels && inc.labels.fixed_in);

      var item = {
        id: inc.id,
        source: inc.source,
        title: inc.title,
        severity: inc.severity,
        at: inc.first_seen,
        server: servers[0] || null,
        acknowledged_by: inc.acknowledged_by,
        silenced: Boolean(inc.silenced),
        fixable: inc.nature === 'vulnerability' ? fixable : true,
      };

      // Nobody has to end a new version: it is a notice, and waits for a month.
      var isNews = inc.status === 'notice' && Date.parse(inc.last_seen) >= fromMs;
      if (kind === 'watchtower' && isNews) updated.push(item);
      var isUpdate = kind === 'diun' && isNews;
      if (inc.status !== 'open' && !isUpdate) return;

      var targets = [];
      images.forEach(function (v) {
        targets.push(ensure('image', v));
      });
      if (images.length === 0) {
        repos.forEach(function (v) {
          targets.push(ensure('repository', v));
        });
      }
      targets.forEach(function (t) {
        servers.forEach(function (s) {
          if (t.servers.indexOf(s) < 0) t.servers.push(s);
        });
        if (t.subject.kind === 'image') {
          repos.forEach(function (r) {
            if (t.made.indexOf(r) < 0) t.made.push(r);
          });
        }
        (isUpdate ? t.updates : t.problems).push(item);
      });

      advisories.forEach(function (adv) {
        var f = flawsMap.get(adv) || { name: adv, things: [], fixable: false };
        targets.forEach(function (t) {
          if (
            !f.things.some(function (x) {
              return x.kind === t.subject.kind && x.value === t.subject.value;
            })
          ) {
            f.things.push(t.subject);
          }
        });
        if (fixable) f.fixable = true;
        flawsMap.set(adv, f);
      });
    });

    var list = Array.from(things.values()).map(function (t) {
      t.problems.sort(function (a, b) {
        return SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || Date.parse(b.at) - Date.parse(a.at);
      });
      t.updates.sort(function (a, b) {
        return Date.parse(b.at) - Date.parse(a.at);
      });
      t.to_do = t.updates.length > 0 || t.problems.some(function (p) { return p.fixable; });
      t.needs_somebody =
        t.problems.some(function (p) { return p.fixable && !p.acknowledged_by && !p.silenced; }) ||
        t.updates.some(function (u) { return !u.acknowledged_by && !u.silenced; });
      return t;
    });
    list.sort(function (a, b) {
      var aw = a.problems.reduce(function (m, p) { return Math.max(m, SEVERITY_RANK[p.severity]); }, 0);
      var bw = b.problems.reduce(function (m, p) { return Math.max(m, SEVERITY_RANK[p.severity]); }, 0);
      return (b.to_do ? 1 : 0) - (a.to_do ? 1 : 0) || bw - aw || a.subject.value.localeCompare(b.subject.value);
    });

    var flaws = Array.from(flawsMap.values()).filter(function (f) {
      return f.things.length >= 2;
    });
    updated.sort(function (a, b) {
      return Date.parse(b.at) - Date.parse(a.at);
    });
    return {
      days: 30,
      things: list,
      flaws: flaws,
      flaws_total: flaws.length,
      flaws_cut: false,
      updated: updated.slice(0, 12),
    };
  }

  function pickWebsiteRange(state, days) {
    if (days >= 90) return state.raw.websitesByDays[90];
    if (days >= 30) return state.raw.websitesByDays[30];
    if (days >= 7) return state.raw.websitesByDays[7];
    return state.raw.websitesByDays[1];
  }

  function getWebsites(state, params) {
    var range = pickWebsiteRange(state, parseIntParam(params.get('days'), 1));
    return {
      parts: range.parts,
      watchers: range.watchers,
      websites: range.sites.map(function (s) { return s.website; }),
    };
  }

  function getWebsite(state, siteId, params) {
    var range = pickWebsiteRange(state, parseIntParam(params.get('days'), 1));
    var found = range.sites.find(function (s) { return s.website.id === siteId; });
    if (!found) return null;
    return {
      parts: range.parts,
      watchers: range.watchers,
      website: found.website,
      lines: found.lines,
      alerts: found.alerts,
      failures: found.failures,
    };
  }

  function matchAddress(ip, filter) {
    if (!filter) return true;
    if (filter.endsWith('/24')) {
      var prefix = filter.slice(0, -3).split('.').slice(0, 3).join('.') + '.';
      return ip.indexOf(prefix) === 0;
    }
    return ip === filter;
  }

  /** When what an attack was blocked for ends, or nothing if it was not. */
  function blockEnd(a) {
    if (a.outcome !== 'blocked') return null;
    return a.hours === null ? Infinity : Date.parse(a.at) + a.hours * 3600_000;
  }

  /** How each address is blocked now. CrowdSec does it everywhere, and fail2ban on one server. */
  function blocksNow(attacks, nowMs) {
    var blocks = new Map();
    attacks.forEach(function (a) {
      var end = blockEnd(a);
      if (end === null || end <= nowMs) return;
      var block = blocks.get(a.address) || { everywhere: 0, there: 0, on: [] };
      blocks.set(a.address, block);
      if (a.tool === 'crowdsec') block.everywhere = Math.max(block.everywhere, end);
      else {
        block.there = Math.max(block.there, end);
        if (block.on.indexOf(a.server) < 0) block.on.push(a.server);
      }
    });
    return blocks;
  }

  function byText(a, b) {
    return a.localeCompare(b);
  }

  function emptyCounts() {
    return { blocked: 0, simulated: 0, allowed: 0 };
  }

  function addCount(counts, outcome) {
    counts[outcome] = (counts[outcome] || 0) + 1;
  }

  function rankShares(rows, keyFn) {
    var map = new Map();
    rows.forEach(function (r) {
      var key = keyFn(r);
      if (!key) return;
      var entry = map.get(key);
      if (!entry) {
        entry = { name: key, counts: emptyCounts() };
        map.set(key, entry);
      }
      addCount(entry.counts, r.outcome);
    });
    return Array.from(map.values()).sort(function (a, b) {
      var ta = a.counts.blocked + a.counts.simulated + a.counts.allowed;
      var tb = b.counts.blocked + b.counts.simulated + b.counts.allowed;
      return tb - ta || a.name.localeCompare(b.name);
    });
  }

  function filterAttacks(state, params) {
    var days = Math.max(1, parseIntParam(params.get('days'), 1));
    var blockedOnly = parseBool(params.get('blocked')) === true;
    var toMs = state.nowMs;
    var fromMs = toMs - days * 86400_000;
    var outcome = params.get('outcome') || undefined;
    var tool = params.get('tool') || undefined;
    var rule = params.get('rule') || undefined;
    var target = params.get('target') || undefined;
    var country = params.get('country') || undefined;
    var network = params.get('network') || undefined;
    var address = params.get('address') || undefined;

    // Whatever the days: a block may be longer than those asked for.
    var known = state.raw.attacks.filter(function (a) {
      return !(
        (outcome && a.outcome !== outcome) ||
        (tool && a.tool !== tool) ||
        (rule && a.rule !== rule) ||
        (target && a.target !== target) ||
        (country && a.country !== country) ||
        (network && a.network !== network) ||
        (address && !matchAddress(a.address, address))
      );
    });
    var blocks = blocksNow(known, toMs);
    var rows = known.filter(function (a) {
      return blockedOnly ? blocks.has(a.address) : Date.parse(a.at) >= fromMs;
    });
    return { rows: rows, known: known, blocks: blocks, fromMs: fromMs, toMs: toMs };
  }

  function buildAttackers(rows, blocks) {
    var map = new Map();
    rows.forEach(function (r) {
      var entry = map.get(r.address);
      if (!entry) {
        var block = blocks.get(r.address);
        var until = block ? block.everywhere || block.there : 0;
        entry = {
          address: r.address,
          country: r.country,
          network: r.network,
          counts: emptyCounts(),
          tools: [],
          rules: [],
          targets: [],
          last: r.at,
          blocked_until: until && until !== Infinity ? new Date(until).toISOString() : null,
          blocked_for_good: until === Infinity,
          blocked_on: block && !block.everywhere ? block.on.slice().sort(byText) : [],
          blocked_somewhere: false,
          block_unknown: false,
        };
        map.set(r.address, entry);
      }
      addCount(entry.counts, r.outcome);
      if (entry.tools.indexOf(r.tool) < 0) entry.tools.push(r.tool);
      if (entry.rules.indexOf(r.rule) < 0) entry.rules.push(r.rule);
      if (entry.targets.indexOf(r.target) < 0) entry.targets.push(r.target);
      if (Date.parse(r.at) > Date.parse(entry.last)) entry.last = r.at;
    });
    return Array.from(map.values()).sort(function (a, b) {
      var ta = a.counts.blocked + a.counts.simulated + a.counts.allowed;
      var tb = b.counts.blocked + b.counts.simulated + b.counts.allowed;
      return tb - ta || Date.parse(b.last) - Date.parse(a.last);
    });
  }

  function buildHours(rows) {
    var map = new Map();
    rows.forEach(function (r) {
      var d = new Date(Date.parse(r.at));
      d.setUTCMinutes(0, 0, 0);
      var key = d.toISOString();
      var entry = map.get(key);
      if (!entry) {
        entry = { at: key, counts: emptyCounts() };
        map.set(key, entry);
      }
      addCount(entry.counts, r.outcome);
    });
    return Array.from(map.values()).sort(function (a, b) {
      return Date.parse(a.at) - Date.parse(b.at);
    });
  }

  function buildFindings(state, filtered) {
    var rows = filtered.rows;
    var findings = [];
    var group = function (map, key, value) {
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(value);
    };
    var several = function (map) {
      return Array.from(map.keys()).filter(function (key) { return map.get(key).size > 1; }).sort(byText);
    };
    var everywhere = blocksNow(state.raw.attacks.filter(function (a) { return a.tool === 'crowdsec'; }), filtered.toMs);
    var tools = new Map();
    var servers = new Map();
    var ranges = new Map();
    rows.forEach(function (r) {
      group(tools, r.address, r.tool);
      // CrowdSec tells the rest.
      if (r.tool === 'fail2ban' && !everywhere.has(r.address)) group(servers, r.address, r.server);
      var range = r.address.split('.').slice(0, 3).join('.') + '.0/24';
      var of = ranges.get(range) || { range: range, network: null, addresses: new Set(), attacks: 0 };
      ranges.set(range, of);
      of.network = of.network || r.network;
      of.addresses.add(r.address);
      of.attacks += 1;
    });
    if (several(tools).length > 0) findings.push({ kind: 'both', addresses: several(tools) });
    if (several(servers).length > 0) findings.push({ kind: 'several_servers', addresses: several(servers) });
    Array.from(ranges.values())
      .filter(function (one) { return one.addresses.size >= MANY_NEIGHBORS; })
      .sort(function (a, b) { return b.attacks - a.attacks || a.range.localeCompare(b.range); })
      .slice(0, MAX_FINDINGS)
      .forEach(function (one) {
        findings.push({ kind: 'neighbors', range: one.range, network: one.network, addresses: one.addresses.size, attacks: one.attacks });
      });

    // They attacked again where they had been blocked, once the block ended.
    var ends = new Map();
    var returned = new Set();
    filtered.known.slice().reverse().forEach(function (a) {
      var there = a.address + ' ' + (a.tool === 'crowdsec' ? '' : a.server);
      var until = Math.max(ends.get(there) || 0, ends.get(a.address + ' ') || 0);
      var at = Date.parse(a.at);
      if (at >= filtered.fromMs && until && until < at) returned.add(a.address);
      var end = blockEnd(a);
      if (end !== null) ends.set(there, Math.max(ends.get(there) || 0, end));
    });
    if (returned.size > 0) findings.push({ kind: 'returned', addresses: Array.from(returned).sort(byText) });

    var stopped = new Set();
    rows.forEach(function (r) {
      if (r.tool === 'crowdsec' && r.outcome === 'blocked') stopped.add(r.address);
    });
    var simulated = new Map();
    rows.forEach(function (r) {
      if (r.outcome === 'simulated' && !stopped.has(r.address)) group(simulated, r.rule, r.address);
    });
    Array.from(simulated)
      .sort(function (a, b) { return b[1].size - a[1].size; })
      .slice(0, MAX_FINDINGS)
      .forEach(function (one) {
        findings.push({ kind: 'only_simulated', rule: one[0], addresses: one[1].size });
      });
    return findings;
  }

  /** Where the attacks of the last day come from, whatever the days asked for. */
  function buildLights(known, nowMs) {
    var places = new Map();
    known.forEach(function (r) {
      if (Date.parse(r.at) < nowMs - 24 * 3600_000 || !r.country) return;
      var key = r.country + ' ' + r.coord;
      var entry = places.get(key);
      // The first one is the latest.
      if (!entry) places.set(key, { at: r.coord, country: r.country, attacks: 1, last: r.at });
      else entry.attacks += 1;
    });
    return {
      hours: 24,
      places: Array.from(places.values()).sort(function (a, b) {
        return b.attacks - a.attacks || Date.parse(b.last) - Date.parse(a.last);
      }),
    };
  }

  function attackRow(r) {
    return {
      id: r.id,
      at: r.at,
      title: r.title,
      tool: r.tool,
      address: r.address,
      country: r.country,
      network: r.network,
      rule: r.rule,
      target: r.target,
      outcome: r.outcome,
      events: r.events,
    };
  }

  function getAttacks(state, params) {
    var filtered = filterAttacks(state, params);
    var rows = filtered.rows;
    var limit = Math.min(MAX_ROWS, parseIntParam(params.get('limit'), MAX_ROWS));
    var counts = emptyCounts();
    rows.forEach(function (r) { addCount(counts, r.outcome); });
    var attackers = buildAttackers(rows, filtered.blocks);
    var knownSince = state.raw.attacks.length ? state.raw.attacks[state.raw.attacks.length - 1].at : null;
    return {
      from: new Date(filtered.fromMs).toISOString(),
      to: new Date(filtered.toMs).toISOString(),
      known_since: knownSince,
      counts: counts,
      addresses: attackers.length,
      blocked_now: filtered.blocks.size,
      findings: buildFindings(state, filtered),
      hours: buildHours(rows),
      tools: rankShares(rows, function (r) { return r.tool; }),
      rules: rankShares(rows, function (r) { return r.rule; }),
      targets: rankShares(rows, function (r) { return r.target; }),
      countries: rankShares(rows, function (r) { return r.country; }),
      networks: rankShares(rows, function (r) { return r.network; }),
      lights: buildLights(filtered.known, state.nowMs),
      attackers: attackers.slice(0, limit),
      attacks: rows.slice(0, limit).map(attackRow),
    };
  }

  function getAttackHours(state, params) {
    var filtered = filterAttacks(state, params);
    var counts = emptyCounts();
    filtered.rows.forEach(function (r) { addCount(counts, r.outcome); });
    return {
      to: new Date(filtered.toMs).toISOString(),
      counts: counts,
      blocked_now: filtered.blocks.size,
      hours: buildHours(filtered.rows),
    };
  }

  function getAttackList(state, params) {
    var filtered = filterAttacks(state, params);
    var limit = Math.min(MAX_ROWS, parseIntParam(params.get('limit'), MAX_ROWS));
    var skip = parseIntParam(params.get('skip'), 0);
    var counts = emptyCounts();
    filtered.rows.forEach(function (r) { addCount(counts, r.outcome); });
    var address = params.get('address');
    var from = null;
    if (address && filtered.rows.length > 0) {
      var attackers = buildAttackers(filtered.rows, filtered.blocks);
      var nets = rankShares(filtered.rows, function (r) { return r.network; }).map(function (s) { return s.name; });
      from = {
        attacker: attackers[0],
        addresses: attackers.length,
        blocked_now: filtered.blocks.size,
        networks: nets,
        last: filtered.rows[0].at,
      };
    }
    return {
      counts: counts,
      from: from,
      rows: filtered.rows.slice(skip, skip + limit).map(attackRow),
    };
  }

  function getAttackers(state, params) {
    var filtered = filterAttacks(state, params);
    var limit = Math.min(MAX_ROWS, parseIntParam(params.get('limit'), MAX_ROWS));
    var skip = parseIntParam(params.get('skip'), 0);
    var attackers = buildAttackers(filtered.rows, filtered.blocks);
    var knownSince = state.raw.attacks.length ? state.raw.attacks[state.raw.attacks.length - 1].at : null;
    return {
      known_since: knownSince,
      addresses: attackers.length,
      blocked_now: filtered.blocks.size,
      rows: attackers.slice(skip, skip + limit),
    };
  }

  function handlePreview(state, body) {
    var channel = state.raw.destinations.find(function (d) { return d.name === body.destination; });
    if (!channel) return textResponse('there is no such destination', 404);
    var inc = body.incident === null || body.incident === undefined ? null : state.byId.get(body.incident);
    if (inc === undefined) return textResponse('that alert is no longer kept', 404);
    try {
      return jsonResponse(preview(channel, inc, body, { page: location.origin, now: state.nowMs }));
    } catch (err) {
      return textResponse(err.message, 422);
    }
  }

  function readJsonBody(input, init) {
    var raw = init && init.body !== undefined
      ? Promise.resolve(String(init.body))
      : input instanceof Request
        ? input.clone().text()
        : Promise.resolve('');
    return raw.then(function (text) {
      if (!text) return {};
      return JSON.parse(text);
    });
  }

  function handleRequest(method, url, input, init) {
    return loadState().then(function (state) {
      var p = url.pathname;
      var q = url.searchParams;

      if (p === '/playground/preview' && method === 'POST') {
        return readJsonBody(input, init).then(
          function (previewBody) {
            return handlePreview(state, previewBody);
          },
          function () {
            return textResponse('Invalid JSON', 400);
          },
        );
      }
      if (p === '/playground/send' && method === 'POST') {
        return textResponse('the demo sends nothing', 502);
      }

      if (p === '/api/v1/overview') return jsonResponse(getOverview(state));
      if (p === '/api/v1/alert-tallies') return jsonResponse(computeAlertTallies(state));
      if (p === '/api/v1/history') return jsonResponse(getHistory(state, q));
      if (p === '/api/v1/software') return jsonResponse(getSoftware(state));
      if (p === '/api/v1/websites') return jsonResponse(getWebsites(state, q));
      if (p === '/api/v1/attacks') return jsonResponse(getAttacks(state, q));
      if (p === '/api/v1/attacks/hours') return jsonResponse(getAttackHours(state, q));
      if (p === '/api/v1/attacks/list') return jsonResponse(getAttackList(state, q));
      if (p === '/api/v1/attacks/addresses') return jsonResponse(getAttackers(state, q));
      if (p === '/api/v1/crowdsec/health') return jsonResponse(state.raw.crowdsecHealth);

      if (p === '/api/v1/incidents' && method === 'POST') {
        return readJsonBody(input, init).then(
          function (bulk) {
            var refused = refuseAction(bulk.act);
            if (refused) return textResponse(refused, 422);
            var updated = 0;
            (bulk.ids || []).forEach(function (id) {
              var inc = state.byId.get(id);
              if (inc && inc.status === 'open' && !isAlready(inc, bulk.act.action)) {
                applyAction(state, inc, bulk.act);
                updated += 1;
              }
            });
            return jsonResponse(updated);
          },
          function () {
            return textResponse('Invalid JSON', 400);
          },
        );
      }

      if (p === '/api/v1/incidents') {
        var open = parseBool(q.get('open')) === true;
        var filtered = filterIncidents(state, q, open);
        if (parseBool(q.get('selection')) === true) {
          return jsonResponse(filtered.map(function (inc) { return inc.id; }));
        }
        var sort = q.get('sort') || undefined;
        var desc = parseBool(q.get('descending')) === true;
        var sorted = sortIncidents(filtered, open, sort, desc);
        var skip = parseIntParam(q.get('skip'), 0);
        var limit = Math.min(MAX_INCIDENTS, parseIntParam(q.get('limit'), MAX_INCIDENTS));
        var sliced = sorted.slice(skip, skip + limit);
        if (parseBool(q.get('rows')) === true) return jsonResponse(sliced.map(toRow));
        return jsonResponse(sliced);
      }

      var actionMatch = /^\/api\/v1\/incidents\/(\d+)\/actions$/.exec(p);
      if (actionMatch && method === 'POST') {
        var actionId = Number(actionMatch[1]);
        var actionInc = state.byId.get(actionId);
        if (!actionInc) return textResponse('Not found', 404);
        return readJsonBody(input, init).then(
          function (actBody) {
            var refused = refuseAction(actBody);
            if (refused) return textResponse(refused, 422);
            if (actionInc.status !== 'open') return textResponse('this alert has ended', 409);
            applyAction(state, actionInc, actBody);
            return jsonResponse(incidentPage(state, actionId));
          },
          function () {
            return textResponse('Invalid JSON', 400);
          },
        );
      }

      var incMatch = /^\/api\/v1\/incidents\/(\d+)$/.exec(p);
      if (incMatch) {
        var page = incidentPage(state, Number(incMatch[1]));
        return page ? jsonResponse(page) : textResponse('Not found', 404);
      }

      var siteMatch = /^\/api\/v1\/websites\/([^/]+)$/.exec(p);
      if (siteMatch) {
        var sitePage = getWebsite(state, decodeURIComponent(siteMatch[1]), q);
        return sitePage ? jsonResponse(sitePage) : textResponse('Not found', 404);
      }

      return textResponse('Not found', 404);
    });
  }

  window.fetch = function (input, init) {
    var rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    var url;
    try {
      url = new URL(rawUrl, location.origin);
    } catch {
      return originalFetch(input, init);
    }
    if (
      url.origin === location.origin &&
      (url.pathname.indexOf('/api/v1/') === 0 || url.pathname.indexOf('/playground/') === 0)
    ) {
      var method = (init && init.method) || (input instanceof Request ? input.method : 'GET');
      return handleRequest(method.toUpperCase(), url, input, init);
    }
    return originalFetch(input, init);
  };
})();
