// Static demo fetch shim for demo.alertfold.com.
// Intercepts Alertfold web UI API calls (/api/v1/* and /playground/*), serves data from
// /demo-data.json, and keeps interactive actions (acknowledge, silence) in memory.
'use strict';

(function () {
  var DATA_URL = '/demo-data.json';
  var MODULE_KINDS = { crowdsec: true, fail2ban: true };
  var SEVERITY_RANK = { critical: 3, warning: 2, info: 1 };
  var NATURE_COLOR = {
    outage: '#cf222e',
    degradation: '#bf8700',
    security: '#8250df',
    vulnerability: '#cf222e',
    update: '#0969da',
    task: '#1a7f37',
  };
  var SEVERITY_ICON = {
    critical: '🔴',
    warning: '🟠',
    info: '🔵',
  };

  var originalFetch = window.fetch.bind(window);
  var statePromise = null;

  function loadState() {
    if (!statePromise) {
      statePromise = originalFetch(DATA_URL, { cache: 'no-cache' })
        .then(function (res) {
          if (!res.ok) throw new Error('Failed to load demo data: ' + res.status);
          return res.json();
        })
        .then(function (raw) {
          var byId = new Map();
          var sourceKinds = new Map();
          raw.sources.forEach(function (s) {
            sourceKinds.set(s.name, s.kind);
          });
          raw.incidents.forEach(function (inc) {
            byId.set(inc.id, inc);
          });
          return {
            raw: raw,
            byId: byId,
            sourceKinds: sourceKinds,
            nowMs: Date.parse(raw.generated_at) || Date.now(),
          };
        })
        .catch(function (err) {
          statePromise = null;
          throw err;
        });
    }
    return statePromise;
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
      if (app && inc.service !== app) return false;
      return true;
    });
  }

  function whenOf(inc) {
    return Date.parse(inc.status === 'open' ? inc.first_seen : inc.resolved_at || inc.last_seen);
  }

  function sortIncidents(list, open, sort, descending) {
    var copy = list.slice();
    var dir = descending ? -1 : 1;
    copy.sort(function (a, b) {
      if (sort === 'severity') {
        return (SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]) * dir || whenOf(b) - whenOf(a);
      }
      if (sort === 'nature') {
        return a.nature.localeCompare(b.nature) * dir || whenOf(b) - whenOf(a);
      }
      if (sort === 'source') {
        return a.source.localeCompare(b.source) * dir || whenOf(b) - whenOf(a);
      }
      if (sort === 'count') {
        return (a.count - b.count) * dir || whenOf(b) - whenOf(a);
      }
      if (sort === 'when') {
        return (whenOf(a) - whenOf(b)) * dir;
      }
      if (sort === 'handled') {
        var ah = a.acknowledged_by || a.silenced ? 1 : 0;
        var bh = b.acknowledged_by || b.silenced ? 1 : 0;
        return ah - bh || SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || whenOf(b) - whenOf(a);
      }
      if (open) {
        return SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || whenOf(b) - whenOf(a);
      }
      return whenOf(b) - whenOf(a);
    });
    return copy;
  }

  function toRow(inc) {
    var summary = inc.summary.length > 180 ? inc.summary.slice(0, 180) : inc.summary;
    return {
      id: inc.id,
      source: inc.source,
      status: inc.status,
      nature: inc.nature,
      severity: inc.severity,
      title: inc.title,
      summary: summary,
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
      var app = inc.service ? [inc.service] : [];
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
    var exactKinds = ['site', 'image', 'repository', 'advisory', 'address'];
    var same = [];
    var nearby = [];
    var startMs = Date.parse(inc.first_seen);
    var myServers = subjectsOf(inc, ['server']);

    state.raw.incidents.forEach(function (other) {
      if (other.id === inc.id) return;
      var sharedSame = other.about.filter(function (s) {
        return (
          exactKinds.indexOf(s.kind) >= 0 &&
          inc.about.some(function (m) {
            return m.kind === s.kind && m.value === s.value;
          })
        );
      });
      if (sharedSame.length > 0) {
        same.push({
          id: other.id,
          source: other.source,
          status: other.status,
          severity: other.severity,
          title: other.title,
          first_seen: other.first_seen,
          shared: sharedSame,
        });
        return;
      }
      if (myServers.length === 0) return;
      var dt = Math.abs(Date.parse(other.first_seen) - startMs);
      if (dt > 2 * 3600_000) return;
      var sharedServers = other.about.filter(function (s) {
        return s.kind === 'server' && myServers.indexOf(s.value) >= 0;
      });
      if (sharedServers.length > 0) {
        nearby.push({
          id: other.id,
          source: other.source,
          status: other.status,
          severity: other.severity,
          title: other.title,
          first_seen: other.first_seen,
          shared: sharedServers,
        });
      }
    });

    var byRecent = function (a, b) {
      return Date.parse(b.first_seen) - Date.parse(a.first_seen);
    };
    same.sort(byRecent);
    nearby.sort(byRecent);
    return {
      same: { total: same.length, some: same.slice(0, 6) },
      nearby: { total: nearby.length, some: nearby.slice(0, 6) },
    };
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

  function applyAction(state, inc, body) {
    var nowIso = new Date().toISOString();
    var changes = state.raw.changesById[inc.id] || [];
    state.raw.changesById[inc.id] = changes;
    if (body.action === 'acknowledge') {
      inc.acknowledged_by = 'You';
      changes.push({ kind: 'acknowledged', at: nowIso, last_at: nowIso, count: 1, severity: inc.severity, author: 'You' });
    } else if (body.action === 'release') {
      inc.acknowledged_by = null;
      changes.push({ kind: 'released', at: nowIso, last_at: nowIso, count: 1, severity: inc.severity, author: 'You' });
    } else if (body.action === 'silence') {
      var until = typeof body.seconds === 'number' ? new Date(Date.now() + body.seconds * 1000).toISOString() : null;
      inc.silenced = { by: 'You', until: until };
      changes.push({ kind: 'silenced', at: nowIso, last_at: nowIso, count: 1, severity: inc.severity, author: 'You' });
    } else if (body.action === 'unsilence') {
      inc.silenced = null;
      changes.push({ kind: 'unsilenced', at: nowIso, last_at: nowIso, count: 1, severity: inc.severity, author: 'You' });
    }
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
      var changes = state.raw.changesById[inc.id] || [];
      var quiet = changes.some(function (c) {
        return c.kind === 'quiet';
      });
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
        quiet: quiet,
      });
    });
    spans.sort(function (a, b) {
      return Date.parse(a.start) - Date.parse(b.start);
    });
    var truncated = spans.length > 500;
    return {
      from: new Date(fromMs).toISOString(),
      to: new Date(toMs).toISOString(),
      spans: truncated ? spans.slice(-500) : spans,
      truncated: truncated,
    };
  }

  function getSoftware(state) {
    var things = new Map();
    var flawsMap = new Map();
    var updated = [];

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

      if (kind === 'watchtower' && inc.status === 'notice') {
        updated.push(item);
        return;
      }
      if (inc.status !== 'open') return;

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
        if (inc.nature === 'vulnerability') t.problems.push(item);
        if (inc.nature === 'update') t.updates.push(item);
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
    var fromMs = blockedOnly ? 0 : toMs - days * 86400_000;
    var outcome = params.get('outcome') || undefined;
    var tool = params.get('tool') || undefined;
    var rule = params.get('rule') || undefined;
    var target = params.get('target') || undefined;
    var country = params.get('country') || undefined;
    var network = params.get('network') || undefined;
    var address = params.get('address') || undefined;

    var rows = state.raw.attacks.filter(function (a) {
      if (!blockedOnly && Date.parse(a.at) < fromMs) return false;
      if (blockedOnly) {
        var blk = state.raw.blocks[a.address];
        if (!blk || Date.parse(blk.until) <= toMs) return false;
      }
      if (outcome && a.outcome !== outcome) return false;
      if (tool && a.tool !== tool) return false;
      if (rule && a.rule !== rule) return false;
      if (target && a.target !== target) return false;
      if (country && a.country !== country) return false;
      if (network && a.network !== network) return false;
      if (address && !matchAddress(a.address, address)) return false;
      return true;
    });
    return { rows: rows, fromMs: fromMs || (state.raw.attacks.length ? Date.parse(state.raw.attacks[state.raw.attacks.length - 1].at) : toMs), toMs: toMs, days: days };
  }

  function buildAttackers(state, rows) {
    var map = new Map();
    rows.forEach(function (r) {
      var entry = map.get(r.address);
      if (!entry) {
        var blk = state.raw.blocks[r.address];
        var active = blk && Date.parse(blk.until) > state.nowMs;
        entry = {
          address: r.address,
          country: r.country,
          network: r.network,
          counts: emptyCounts(),
          tools: [],
          rules: [],
          targets: [],
          last: r.at,
          blocked_until: active ? blk.until : null,
          blocked_for_good: Boolean(active && blk.forGood),
          blocked_on: active && blk.partial ? blk.servers : [],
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

  function buildFindings(rows, attackers) {
    var findings = [];
    var bySubnet = new Map();
    rows.forEach(function (r) {
      var net = r.address.split('.').slice(0, 3).join('.') + '.0/24';
      var item = bySubnet.get(net);
      if (!item) {
        item = { range: net, network: r.network, addrs: new Set(), attacks: 0 };
        bySubnet.set(net, item);
      }
      item.addrs.add(r.address);
      item.attacks += 1;
    });
    Array.from(bySubnet.values())
      .filter(function (s) { return s.addrs.size >= 5; })
      .sort(function (a, b) { return b.addrs.size - a.addrs.size; })
      .slice(0, 2)
      .forEach(function (s) {
        findings.push({
          kind: 'neighbors',
          range: s.range,
          network: s.network,
          addresses: s.addrs.size,
          attacks: s.attacks,
        });
      });

    var both = attackers.filter(function (a) { return a.tools.length >= 2; }).map(function (a) { return a.address; });
    if (both.length > 0) findings.push({ kind: 'both', addresses: both });

    var serversByIp = new Map();
    rows.forEach(function (r) {
      if (!r.server) return;
      var set = serversByIp.get(r.address) || new Set();
      set.add(r.server);
      serversByIp.set(r.address, set);
    });
    var multiServer = [];
    serversByIp.forEach(function (set, ip) {
      if (set.size >= 2) multiServer.push(ip);
    });
    if (multiServer.length > 0) findings.push({ kind: 'several_servers', addresses: multiServer });

    var simByRule = new Map();
    rows.forEach(function (r) {
      var item = simByRule.get(r.rule) || { sim: 0, other: 0, addrs: new Set() };
      if (r.outcome === 'simulated') item.sim += 1;
      else item.other += 1;
      item.addrs.add(r.address);
      simByRule.set(r.rule, item);
    });
    simByRule.forEach(function (v, rule) {
      if (v.sim > 0 && v.other === 0) {
        findings.push({ kind: 'only_simulated', rule: rule, addresses: v.addrs.size });
      }
    });

    var returned = attackers
      .filter(function (a) { return a.counts.blocked + a.counts.simulated + a.counts.allowed >= 4; })
      .map(function (a) { return a.address; });
    if (returned.length > 0) findings.push({ kind: 'returned', addresses: returned });

    return findings;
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
    var limit = parseIntParam(params.get('limit'), 10);
    var counts = emptyCounts();
    rows.forEach(function (r) { addCount(counts, r.outcome); });
    var attackers = buildAttackers(state, rows);
    var blockedNow = attackers.filter(function (a) { return a.blocked_until; }).length;
    var lightsHours = Math.min(24, filtered.days * 24);
    var lightsSinceMs = state.nowMs - lightsHours * 3600_000;
    var lightsMap = new Map();
    rows.forEach(function (r) {
      if (Date.parse(r.at) < lightsSinceMs) return;
      var key = r.coord ? r.coord[0] + ',' + r.coord[1] : r.country || '';
      var entry = lightsMap.get(key);
      if (!entry) {
        entry = { at: r.coord || null, country: r.country, attacks: 0, last: r.at };
        lightsMap.set(key, entry);
      }
      entry.attacks += 1;
      if (Date.parse(r.at) > Date.parse(entry.last)) entry.last = r.at;
    });
    var knownSince = state.raw.attacks.length ? state.raw.attacks[state.raw.attacks.length - 1].at : null;
    return {
      from: new Date(filtered.fromMs).toISOString(),
      to: new Date(filtered.toMs).toISOString(),
      known_since: knownSince,
      counts: counts,
      addresses: attackers.length,
      blocked_now: blockedNow,
      findings: buildFindings(rows, attackers),
      hours: buildHours(rows),
      tools: rankShares(rows, function (r) { return r.tool; }),
      rules: rankShares(rows, function (r) { return r.rule; }),
      targets: rankShares(rows, function (r) { return r.target; }),
      countries: rankShares(rows, function (r) { return r.country; }),
      networks: rankShares(rows, function (r) { return r.network; }),
      lights: {
        hours: lightsHours,
        places: Array.from(lightsMap.values()).sort(function (a, b) { return b.attacks - a.attacks; }),
      },
      attackers: attackers.slice(0, limit),
      attacks: rows.slice(0, limit).map(attackRow),
    };
  }

  function getAttackHours(state, params) {
    var filtered = filterAttacks(state, params);
    var counts = emptyCounts();
    filtered.rows.forEach(function (r) { addCount(counts, r.outcome); });
    var attackers = buildAttackers(state, filtered.rows);
    return {
      to: new Date(filtered.toMs).toISOString(),
      counts: counts,
      blocked_now: attackers.filter(function (a) { return a.blocked_until; }).length,
      hours: buildHours(filtered.rows),
    };
  }

  function getAttackList(state, params) {
    var filtered = filterAttacks(state, params);
    var limit = parseIntParam(params.get('limit'), 50);
    var skip = parseIntParam(params.get('skip'), 0);
    var counts = emptyCounts();
    filtered.rows.forEach(function (r) { addCount(counts, r.outcome); });
    var address = params.get('address');
    var from = null;
    if (address && filtered.rows.length > 0) {
      var attackers = buildAttackers(state, filtered.rows);
      var nets = rankShares(filtered.rows, function (r) { return r.network; }).map(function (s) { return s.name; });
      from = {
        attacker: attackers[0],
        addresses: attackers.length,
        blocked_now: attackers.filter(function (a) { return a.blocked_until; }).length,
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
    var limit = parseIntParam(params.get('limit'), 50);
    var skip = parseIntParam(params.get('skip'), 0);
    var attackers = buildAttackers(state, filtered.rows);
    var knownSince = state.raw.attacks.length ? state.raw.attacks[state.raw.attacks.length - 1].at : null;
    return {
      known_since: knownSince,
      addresses: attackers.length,
      blocked_now: attackers.filter(function (a) { return a.blocked_until; }).length,
      rows: attackers.slice(skip, skip + limit),
    };
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeHttpUrl(url) {
    var trimmed = String(url || '').trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : '#';
  }

  function escapeJsonString(text) {
    return JSON.stringify(String(text)).slice(1, -1);
  }

  function lookupVar(values, expr) {
    var parts = expr.trim().split('.');
    var cur = values;
    for (var i = 0; i < parts.length; i += 1) {
      if (cur === null || cur === undefined) return '';
      cur = cur[parts[i]];
    }
    return cur === null || cur === undefined ? '' : cur;
  }

  function renderSimpleTemplate(tpl, values, isJson) {
    var out = tpl;
    out = out.replace(/\{% for link in links %\}([\s\S]*?)\{% endfor %\}/g, function (_, inner) {
      return (values.links || [])
        .map(function (link, idx) {
          return inner
            .replace(/\{% if not loop\.first %\}([\s\S]*?)\{% endif %\}/g, idx > 0 ? '$1' : '')
            .replace(/\{\{\s*link\.url\s*\}\}/g, escapeHtml(safeHttpUrl(link.url)))
            .replace(/\{\{\s*link\.title\s*\}\}/g, escapeHtml(link.title));
        })
        .join('');
    });
    out = out.replace(/\{% for thing in about %\}([\s\S]*?)\{% endfor %\}/g, function (_, inner) {
      return (values.about || [])
        .map(function (thing, idx) {
          return inner
            .replace(/\{% if not loop\.first %\}([\s\S]*?)\{% endif %\}/g, idx > 0 ? '$1' : '')
            .replace(/\{\{\s*thing\.value\s*\}\}/g, escapeHtml(thing.value));
        })
        .join('');
    });
    out = out.replace(/\{% if (not )?([\w.]+) %\}([\s\S]*?)\{% endif %\}/g, function (_, negated, name, inner) {
      var val = lookupVar(values, name);
      var truthy = Array.isArray(val) ? val.length > 0 : Boolean(val);
      return (negated ? !truthy : truthy) ? inner : '';
    });
    out = out.replace(/\{\{\s*([\w.]+)\s*\}\}/g, function (_, expr) {
      var val = lookupVar(values, expr);
      if (isJson) return escapeJsonString(Array.isArray(val) || typeof val === 'object' ? JSON.stringify(val) : val);
      return escapeHtml(Array.isArray(val) || typeof val === 'object' ? JSON.stringify(val) : val);
    });
    return out;
  }

  var EXAMPLES = {
    outage: {
      source: 'gatus',
      service: 'shop',
      title: 'The checkout is down',
      summary: 'shop.example.com/checkout answered 503 to the last 4 checks',
      labels: { endpoint: 'checkout', status: '503' },
      links: [{ title: 'Status page', url: 'https://status.example.com/shop' }],
      about: [{ kind: 'site', value: 'shop.example.com' }, { kind: 'server', value: 'app-1' }],
    },
    degradation: {
      source: 'prometheus',
      service: 'db-1',
      title: 'Disk space is low on db-1',
      summary: '/var/lib/postgresql is at 89% (14.2 GB free)',
      labels: { instance: 'db-1:9100', mount: '/var/lib/postgresql' },
      links: [{ title: 'Disk metrics', url: 'https://metrics.example.com/d/disk-db-1' }],
      about: [{ kind: 'server', value: 'db-1' }],
    },
    security: {
      source: 'crowdsec',
      service: 'edge-1',
      title: 'Many failed logins on edge-1',
      summary: '212 failed SSH attempts in 10 minutes from 9 addresses',
      labels: { unit: 'sshd', user: 'root' },
      links: [],
      about: [{ kind: 'server', value: 'edge-1' }],
    },
    vulnerability: {
      source: 'trivy',
      service: 'acme/shop',
      title: 'acme/shop 4.17.2 has CVE-2026-31337',
      summary: 'Vulnerability in openssl (fixed in 3.0.99)',
      labels: { image: 'acme/shop:4.17.2', cve: 'CVE-2026-31337', fixed_in: '3.0.99' },
      links: [{ title: 'Advisory', url: 'https://advisories.example.com/CVE-2026-31337' }],
      about: [{ kind: 'image', value: 'acme/shop' }, { kind: 'advisory', value: 'CVE-2026-31337' }],
    },
    update: {
      source: 'diun',
      service: 'app-1',
      title: 'acme/shop 4.18.0 is available',
      summary: 'app-1 currently runs 4.17.2',
      labels: { image: 'acme/shop', current: '4.17.2', latest: '4.18.0' },
      links: [{ title: 'Release notes', url: 'https://github.example.com/acme/shop/releases/tag/v4.18.0' }],
      about: [{ kind: 'image', value: 'acme/shop' }, { kind: 'server', value: 'app-1' }],
    },
    task: {
      source: 'tls',
      service: 'wiki',
      title: 'Certificate for wiki.example.com expires in 9 days',
      summary: 'Last automatic renewal failed: DNS-01 TXT record timed out',
      labels: { domain: 'wiki.example.com', days_left: '9' },
      links: [{ title: 'Certificate details', url: 'https://tls.example.com/certs/wiki.example.com' }],
      about: [{ kind: 'site', value: 'wiki.example.com' }, { kind: 'server', value: 'edge-1' }],
    },
  };

  function handlePreview(state, body) {
    var dest = state.raw.destinations.find(function (d) { return d.name === body.destination; }) || state.raw.destinations[0];
    var inc = body.incident !== null && body.incident !== undefined ? state.byId.get(body.incident) : null;
    var exampleNature = body.nature && EXAMPLES[body.nature] ? body.nature : 'outage';
    var example = EXAMPLES[exampleNature];
    var base = inc || Object.assign({
      id: 42,
      status: body.status || 'open',
      nature: exampleNature,
      severity: body.severity || 'critical',
      count: 4,
      episode: 1,
      recurring_since: state.raw.generated_at,
      first_seen: state.raw.generated_at,
      last_seen: state.raw.generated_at,
      resolved_at: body.status === 'resolved' ? state.raw.generated_at : null,
      returned_as: null,
      acknowledged_by: null,
      silenced: null,
    }, example);
    var overrides = body.values || {};
    var status = inc ? inc.status : body.status || base.status;
    var severity = inc ? inc.severity : body.severity || base.severity;
    var icon = status === 'resolved' ? '✅' : SEVERITY_ICON[severity] || '🔵';
    var stateText = status === 'resolved'
      ? '✅ Resolved after 12m'
      : status === 'notice'
        ? 'ℹ️ Notice'
        : icon + ' ' + severity.charAt(0).toUpperCase() + severity.slice(1);
    var values = Object.assign({}, base, overrides, {
      icon: icon,
      state: stateText,
      color: NATURE_COLOR[base.nature] || '#0969da',
      duration: status === 'resolved' ? '12m' : null,
      quiet: null,
      recurrence: base.episode > 1 ? 'Episode ' + base.episode : null,
      still_open: status === 'open' ? '18m' : null,
      continuation: null,
    });
    if (overrides.silenced_by) {
      values.silenced = { by: overrides.silenced_by, until: overrides.silenced_until || null };
    }
    var isJson = dest.format === 'json';
    var msgTpl = body.template !== null && body.template !== undefined ? body.template : dest.template;
    var rendered = renderSimpleTemplate(msgTpl, values, isJson);
    var titleLine = null;
    var textBody = rendered;
    if (dest.titled && !isJson) {
      var idx = rendered.indexOf('\n');
      if (idx >= 0) {
        titleLine = rendered.slice(0, idx);
        textBody = rendered.slice(idx + 1);
      }
    }
    var subjectOut = null;
    if (dest.subject !== null || body.subject !== null) {
      var sTpl = body.subject !== null && body.subject !== undefined ? body.subject : dest.subject || '';
      subjectOut = {
        template: sTpl,
        config: 'subject = ' + JSON.stringify(sTpl),
        title: null,
        text: renderSimpleTemplate(sTpl, values, false),
        error: null,
      };
    }
    return {
      message: {
        template: msgTpl,
        config: 'template = ' + JSON.stringify(msgTpl),
        title: titleLine,
        text: textBody,
        error: null,
      },
      subject: subjectOut,
      table: dest.table,
      format: dest.format,
      titled: dest.titled,
      tags: dest.tags,
      nature: values.nature,
      values: values,
    };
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
            return jsonResponse(handlePreview(state, previewBody));
          },
          function () {
            return textResponse('Invalid JSON', 400);
          },
        );
      }
      if (p === '/playground/send' && method === 'POST') {
        return textResponse('This is a static demo: nothing is sent.', 403);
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
            var updated = 0;
            (bulk.ids || []).forEach(function (id) {
              var inc = state.byId.get(id);
              if (inc && inc.status === 'open') {
                applyAction(state, inc, bulk.act || {});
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
        var limit = parseIntParam(q.get('limit'), 50);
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
