// ローマの野望 ドライバ（MIT）。動作を確かめたゲームの版: Ver.1.3607（2026-12-07）
(() => {
  // ゲーム自身の関数を呼んで操作する（画面はクリックしない）。盤面の値を直接書き換えることはしない。
  const row = id => { const x = INDEX.byId.get(id); return x ? x.row : null; };
  const nm = id => { const r = row(id); return r ? r.NAME : id; };
  const fx = id => { const r = row(id) || {}; return ['ONCE', 'TAP', 'PASSIVE', 'TURNEND'].filter(k => r[k]).map(k => k + ':' + r[k]).join(' '); };
  const P = pid => STATE.players.find(p => p.id === pid);
  const areaRow = id => INDEX.raw.AREA.find(a => a.ID === id) || {};
  const aName = m => areaRow(m.currentAreaId).NAME || m.mapId;
  const mapOf = key => STATE.maps[key] ? key : ((Object.values(STATE.maps).find(m => aName(m).startsWith(key)) || {}).mapId || null);
  const nextT = () => { try { return turnFlowMod.getNextTurn(STATE, INDEX); } catch (e) { return { err: e.message }; } };
  const face = c => c.type === 'UPGRADE' ? c.toFaceId : c.faceId;
  const cand = (c, i, pid) => { const r = row(face(c)) || {}; return { i, type: c.type, card: r.NAME, cost: r.COST, vp: r.VP, ok: bzOutcomesForCandidate(c, pid).length > 0 }; };
  const prompts = () => {
    const o = {};
    if (pendingBuildChoice) o.build = pendingBuildChoice.candidates.map((c, i) => cand(c, i, pendingBuildChoice.playerId));
    if (pendingWhiteOverflowConfirm) o.confirm = pendingWhiteOverflowConfirm.text || '白ダイスが上限を超えて消えます。続けるなら G.confirm(true)';
    if (pendingJob007TapPrompt) o.job007 = '先に宮廷人をタップするか。G.confirm(true/false)';
    if (pendingTurnEndWarning) o.turnEndWarning = JSON.stringify(pendingTurnEndWarning.warnings).slice(0, 200) + ' 続けるなら G.confirm(true)';
    if (pendingTapChoice) o.tapChoice = true;
    if (placementMessage) o.message = placementMessage;
    const pc = (STATE.pendingChoices || []).filter(c => c.kind !== 'SELECT_RESOURCE_CARDS').map(c => ({ kind: c.kind, player: c.playerId, context: String(JSON.stringify(c.context)).slice(0, 200) }));
    if (pc.length) o.choices = pc;
    return o;
  };
  const tot = r => ['A', 'B', 'C', 'Z', 'K'].reduce((s, k) => s + ((r && r[k]) || 0), 0); // 資源の総数（A/B/C/Z はいつでも食料1に替えられるので、払える食料の数）
  const me = pid => { const p = P(pid); return p ? { res: p.resources, total: tot(p.resources), dice: p.dice.map(d => d.id + '=' + (d.kind === 'WHITE' ? 'w' : '') + d.value + (d.placedMapId ? '@' + aName(STATE.maps[d.placedMapId]) : '') + (d.passed ? '(pass)' : '')), acted: turnActionTaken } : null; };
  const done = (pid, extra) => { let re; try { render(STATE); } catch (e) { re = e.message; } return JSON.stringify(Object.assign({}, extra, re ? { renderErr: re } : {}, { prompts: prompts(), me: me(pid), next: nextT(), phase: STATE.phase, round: STATE.round })); };
  const brief = r => r ? { success: r.success, reason: r.reason } : r;
  const myTurn = pid => { if (pendingBuildChoice) return pendingBuildChoice.playerId === pid; if (turnActionTaken) return lastTurnPlayerId === pid; const n = nextT(); return !!(n && n.playerId === pid && (n.type === 'TURN' || n.type === 'ONBOARDING_NEEDED')); };
  const firstSlot = (pid, dieId, mapId) => { const n = STATE.maps[mapId].slots.length; for (let i = 0; i < n; i++) { try { const r = boardMod.previewPlaceDice(STATE, INDEX, { playerId: pid }, dieId, mapId, i); if (r === true || (r && r.success)) return i; } catch (e) {} } return -1; };
  const isW = (pid, dieId) => { try { const d = P(pid).dice.find(x => x.id === dieId); return !!d && boardMod.isDieWildcard(STATE, INDEX, pid, d); } catch (e) { return false; } };
  const wild = (pid, dieId, mapId, pref) => { try { if (!isW(pid, dieId)) return false; const r = boardMod.previewPlaceWildcardDie(STATE, INDEX, { playerId: pid }, dieId, mapId, pref); return !!(r && r.ok); } catch (e) { return false; } };

  const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.hidden && getComputedStyle(e).display !== 'none'; };

  window.G = {
    // --- 読む ---
    snap() { // 盤面の全体
      const s = STATE;
      const score = {}; try { for (const r of scoringMod.rankPlayers(s, INDEX)) score[r.playerId] = r.score; } catch (e) {}
      const dieOwner = {}; for (const p of s.players) for (const d of p.dice) dieOwner[d.id] = p.id + ':' + (d.kind === 'WHITE' ? 'w' : '') + d.value;
      const slotTxt = sl => { const a = Array.isArray(sl) ? sl : [sl]; return a.map(x => { const id = x && (x.dieId || x.id || x); return dieOwner[id] || (typeof id === 'string' ? id : JSON.stringify(x)); }).join('+') || '-'; };
      const players = s.players.map(p => ({
        id: p.id, job: p.jobCardId ? nm(p.jobCardId) + ' [' + fx(p.jobCardId) + ']' : null,
        con: p.conFace ? nm(p.conPhysicalId + p.conFace) : '未選択(表=' + nm(p.conPhysicalId + 'A') + ' / 裏=' + nm(p.conPhysicalId + 'B') + ((STATE.lockedFaceIds || []).includes(p.conPhysicalId + 'B') ? '（鍵つき・選べない）' : '') + ')',
        res: p.resources, total: tot(p.resources), score: score[p.id],
        dice: p.dice.map(d => d.id + '=' + (d.kind === 'WHITE' ? 'w' : '') + d.value + (d.placedMapId ? '@' + aName(s.maps[d.placedMapId]) : '') + (d.passed ? '(pass)' : '')),
        cards: p.ownedCardPhysicalIds.filter(id => !/^(R|JOB|CON)/.test(id)).map(id => { const c = s.cards[id]; const r = row(c.currentFaceId) || {}; return r.NAME + (c.tapped ? '(T)' : '') + (r.VP ? ' ' + r.VP + 'VP' : '') + (fx(c.currentFaceId) ? ' [' + fx(c.currentFaceId) + ']' : ''); })
      }));
      const maps = Object.values(s.maps).map(m => { const a = areaRow(m.currentAreaId); return a.NAME + ' | ' + a.ACTION + (a.fee ? ' | 使用料' + a.fee : '') + ' | 枠 ' + [1, 2, 3, 4, 5, 6].map(i => a['SLOT' + i]).filter(x => x !== undefined && x !== 'NONE').map((d, i) => d + ':' + slotTxt(m.slots[i])).join(' ') + (m.feeOwnerId ? ' | 支配 ' + m.feeOwnerId + (m.accumulatedFee ? ' 貯まり' + m.accumulatedFee : '') : ''); });
      const shops = {};
      for (const [g, sh] of Object.entries(s.shops)) shops[g] = Object.entries(sh.slots).map(([slot, cid]) => { if (!cid) return '空'; const r = row(cid) || {}; const sr = INDEX.raw.SHOP.find(x => x.ID === slot) || {}; return r.NAME + ' | ' + (r.COST || '無料') + (r.VP ? ' | ' + r.VP + 'VP' : '') + (r.DICE ? ' | 目' + r.DICE : '') + (sr.DICE_MIN === '' ? '' : ' | 目' + sr.DICE_MIN + '-' + sr.DICE_MAX) + (sr.ROUND_MIN > s.round ? ' | R' + sr.ROUND_MIN + 'から' : '') + (fx(cid) ? ' | ' + fx(cid) : ''); });
      const quests = Object.keys(s.quests || {}).map(q => { const r = INDEX.raw.QST.find(x => x.ID === q) || {}; let st = ''; try { st = ' ' + JSON.stringify(Object.fromEntries(s.players.map(p => [p.id, qstMod.evalGoalMetric(s, INDEX, p.id, r.GOAL)]))); } catch (e) {} return (r['アイコン'] || q) + st; });
      const pending = (s.pendingChoices || []).map(c => ({ kind: c.kind, player: c.playerId, candidates: c.kind === 'SELECT_RESOURCE_CARDS' ? c.context.candidates.map((id, i) => { const r = row(id) || {}; return i + ':' + r.NAME + '(先攻順' + r.START_ORDER + ')'; }) : undefined, context: c.kind === 'SELECT_RESOURCE_CARDS' ? undefined : String(JSON.stringify(c.context)).slice(0, 200) }));
      return JSON.stringify({ phase: s.phase, round: s.round, turnOrder: s.turnOrder, next: nextT(), quests, players, maps, shops, jobPool: s.round <= 1 ? (s.jobPool || []).map(id => nm(id) + ' [' + fx(id) + ']') : undefined, pending: pending.length ? pending : undefined });
    },
    turn(pid) { return JSON.stringify({ snap: JSON.parse(G.snap()), legal: JSON.parse(G.legal(pid)), prompts: prompts() }); }, // 手番の最初に1回呼ぶ
    async waitTurn(pid, ms) { // 自分の番（または準備の選択、または終局）まで待つ
      const t0 = Date.now();
      for (;;) {
        if (STATE.phase === 'GAME_END') return JSON.stringify({ gameEnd: true });
        if (window.__finalPending) return JSON.stringify({ finalPending: window.__finalPending, note: '最後のターン終了を進行役が判断中。手を止めて報告する' });
        const opening = typeof openingSequenceActive !== 'undefined' && openingSequenceActive && !['P1', 'P2', 'P3', 'P4'].every(id => playerRoles.get(id) === 'HUMAN');
        if ((STATE.pendingChoices || []).some(c => c.kind === 'SELECT_RESOURCE_CARDS' && c.playerId === pid)) return JSON.stringify({ myTurn: true, type: 'SETUP_PICK' });
        if (!opening) {
          if (STATE.phase !== 'SETUP' && myTurn(pid)) return JSON.stringify({ myTurn: true, type: P(pid).jobCardId && P(pid).conFace ? 'TURN' : 'ONBOARDING', round: STATE.round });
        }
        if (Date.now() - t0 > Math.min(ms || 20000, 30000)) { const n = nextT(); return JSON.stringify({ myTurn: false, waitingFor: n.playerId || n.type, round: STATE.round }); }
        await new Promise(r => setTimeout(r, 400));
      }
    },
    // --- 準備 ---
    seats4() { // 4席とも人間にして、速度を即時にする（ラウンド0のうちだけ）
      if (STATE.round >= 1) return done(null, { error: 'もう始まっている' });
      for (const id of ['P2', 'P3', 'P4']) if (playerRoles.get(id) !== 'HUMAN') { playerRoles.set(id, 'HUMAN'); setupMod.redealResourceCandidates(STATE, INDEX, id); }
      aiPacingMode = 'instant'; const sel = document.getElementById('ai-pacing-select'); if (sel) sel.value = 'instant';
      window.__finalPending = null;
      try { sessionStorage.setItem('__offered', JSON.stringify(Object.fromEntries((STATE.pendingChoices || []).filter(c => c.kind === 'SELECT_RESOURCE_CARDS').map(c => [c.playerId, c.context.candidates.map(id => { const r = row(id) || {}; return r.NAME + '(' + r.START_ORDER + ')'; })])))); } catch (e) {} return done(null, { roles: Array.from(playerRoles.entries()) });
    },
    endInfo() { let rank = []; try { const f = STATE.phase === 'GAME_END' ? { rank: scoringMod.rankPlayers(STATE, INDEX) } : JSON.parse(G.final(window.__finalPending || (nextT() || {}).playerId || lastTurnPlayerId)); rank = f.rank || []; } catch (e) {} return JSON.stringify(STATE.players.map(p => { const i = rank.findIndex(r => r.playerId === p.id); return { id: p.id, color: p.dice.filter(d => d.kind !== 'WHITE').length, white: p.dice.filter(d => d.kind === 'WHITE').length, vp: i >= 0 ? rank[i].score : null, rank: i >= 0 ? i + 1 : null }; })); },
    setupInfo() { let offered = {}; try { offered = JSON.parse(sessionStorage.getItem('__offered') || '{}'); } catch (e) {} const first = []; for (const e of (STATE.progressLog || [])) if (e.r === 1 && !first.includes(e.p)) first.push(e.p); return JSON.stringify(STATE.players.map(p => { const cards = p.ownedCardPhysicalIds.filter(id => /^R\d/.test(id)).map(id => row(id) || {}); return { id: p.id, job: p.jobCardId ? nm(p.jobCardId) : null, con: p.conFace ? nm(p.conFace) : null, picked: cards.map(r => r.NAME + '(' + r.START_ORDER + ')'), pickedOrderSum: cards.reduce((a, r) => a + Number(r.START_ORDER || 0), 0), offered: offered[p.id] || null, r1Turn: first.indexOf(p.id) + 1 || null }; })); },
    instant() { aiPacingMode = 'instant'; const sel = document.getElementById('ai-pacing-select'); if (sel) sel.value = 'instant'; window.__finalPending = null; return done(null, { pacing: aiPacingMode }); },
    pickResources(pid, i, j) {
      const c = STATE.pendingChoices.find(c => c.kind === 'SELECT_RESOURCE_CARDS' && c.playerId === pid);
      if (!c) return done(pid, { error: '資源カードの選択は残っていない' });
      const r = setupMod.chooseResourceCards(STATE, pid, [c.context.candidates[i], c.context.candidates[j]]);
      maybeStartRound1(STATE);
      return done(pid, { result: brief(r) });
    },
    pickJob(pid, name) {
      if (!myTurn(pid)) return done(pid, { error: '自分の番ではない' });
      const id = STATE.jobPool.find(x => x === name || nm(x) === name);
      if (!id) return done(pid, { error: 'そのジョブは場にない' });
      const r = setupMod.chooseJob(STATE, INDEX, pid, id);
      return done(pid, { result: brief(r), job: nm(id) });
    },
    pickJobReplacement(pid, name) {
      const c = STATE.pendingChoices.find(c => c.kind === 'PICK_JOB_REPLACEMENT' && c.playerId === pid);
      if (!c) return done(pid, { error: '選ぶものがない' });
      const id = c.context.candidates.find(x => x === name || nm(x) === name);
      return done(pid, { result: brief(setupMod.resolveJobReplacementChoice(STATE, INDEX, pid, id)) });
    },
    pickCon(pid, f) { // 'A'=表 'B'=裏
      const p = P(pid);
      if (!myTurn(pid) || !p.jobCardId) return done(pid, { error: '自分の番ではない、またはジョブが未選択' });
      if (f === 'B' && (STATE.lockedFaceIds || []).includes(p.conPhysicalId + 'B')) return done(pid, { error: '裏はまだ解除されていない' });
      const r = setupMod.chooseConFace(STATE, INDEX, pid, f);
      setupMod.receiveInitialResources(STATE, INDEX, pid);
      return done(pid, { result: brief(r) });
    },
    // --- 手番 ---
    legal(pid) { // 置けるダイスと場所。建築エリアは買える候補も出す
      const p = P(pid), out = {};
      for (const d of p.dice) {
        if (d.placedMapId || d.passed) continue;
        const list = [];
        for (const m of Object.values(STATE.maps)) {
          let w = isW(pid, d.id), s = w ? -1 : firstSlot(pid, d.id, m.mapId);
          if (w ? !wild(pid, d.id, m.mapId) : s < 0) continue;
          let item = aName(m) + (w ? '(☆)' : '#' + s);
          if (m.mapId === boardMod.CASTLE_MAP_ID || m.mapId === boardMod.AREA009_MAP_ID) {
            try {
              const c = gameStateMod.cloneState(STATE);
              const r = w ? boardMod.placeWildcardDie(c, INDEX, { playerId: pid }, d.id, m.mapId) : boardMod.placeDice(c, INDEX, { playerId: pid }, d.id, m.mapId, s);
              const pb = r.actionResult && r.actionResult.pendingBuild;
              item += pb ? ' 買える:[' + pb.candidates.filter(x => bzOutcomesForCandidate(x, pid).length > 0).map(x => nm(face(x))).join(',') + ']' : ' 買えるものなし';
            } catch (e) { item += ' ?'; }
          }
          list.push(item);
        }
        out[d.id + '=' + (d.kind === 'WHITE' ? 'w' : '') + d.value] = list;
      }
      const fa = computeMobileFreeActions(STATE, p);
      return JSON.stringify({ acted: turnActionTaken, place: out, exchanges: fa.exchanges, feeTotal: fa.feeTotal, taps: fa.cards.map(id => id + ':' + nm(STATE.cards[id].currentFaceId) + ' [' + fx(STATE.cards[id].currentFaceId) + ']') });
    },
    place(pid, dieId, area, slot) {
      if (!myTurn(pid)) return done(pid, { error: '自分の番ではない' });
      if (turnActionTaken) return done(pid, { error: 'この手番はもうダイスを置いた' });
      const mapId = mapOf(area); if (!mapId) return done(pid, { error: 'エリアが見つからない' });
      if (isW(pid, dieId)) { if (!wild(pid, dieId, mapId, slot)) return done(pid, { error: 'そこには置けない' }); placeSelectedWildcardDie(STATE, dieId, mapId, slot === null ? undefined : slot); return done(pid, { placed: dieId + '→' + aName(STATE.maps[mapId]) + '(☆)' }); }
      if (slot === undefined || slot === null) slot = firstSlot(pid, dieId, mapId);
      if (slot < 0) { if (!wild(pid, dieId, mapId)) return done(pid, { error: 'そこには置けない' }); placeSelectedWildcardDie(STATE, dieId, mapId); }
      else placeSelectedDie(STATE, dieId, mapId, slot);
      return done(pid, { placed: dieId + '→' + aName(STATE.maps[mapId]) });
    },
    placeGroup(pid, dieIds, area) { // モニュメント用のまとめ置き
      if (!myTurn(pid)) return done(pid, { error: '自分の番ではない' });
      if (turnActionTaken) return done(pid, { error: 'この手番はもうダイスを置いた' });
      const mapId = mapOf(area);
      selectedDieIds = dieIds.slice();
      placeSelectedDiceGroup(STATE, mapId);
      return done(pid, { placed: dieIds.join('+') + '→' + area });
    },
    build(i, k) { // 建築候補 i を買う（軽減の使い方が複数あるときは k 番目）
      if (!pendingBuildChoice) return done(null, { error: '建築の選択中ではない' });
      const pid = pendingBuildChoice.playerId, c = pendingBuildChoice.candidates[i];
      const outs = c ? bzOutcomesForCandidate(c, pid) : [];
      if (!outs.length) return done(pid, { error: 'その候補は払えない' });
      const name = nm(face(c));
      commitBuildCandidate(c, outs[k || 0].bzDiscount);
      return done(pid, { built: name });
    },
    cancel() { handleCancelPreviousActionClick(); return done(null, { cancelled: true }); }, // 直前の操作を取り消す（建築の選択をやめるときも）
    tap(pid, key, extra) { // key: カード名の先頭 または physicalId
      if (!myTurn(pid)) return done(pid, { error: '自分の番ではない' });
      const p = P(pid);
      const id = p.ownedCardPhysicalIds.find(x => x === key || nm(STATE.cards[x].currentFaceId).startsWith(key));
      if (!id) return done(pid, { error: 'そのカードを持っていない' });
      if (STATE.cards[id].tapped) return done(pid, { error: 'タップ済み' });
      const kind = bareTapKind(STATE.cards[id].currentFaceId);
      const r = boardMod.useBareTapAbility(STATE, INDEX, Object.assign({ playerId: pid }, extra || {}), id);
      if (r.success && r.pendingBuild) { pendingBuildChoice = Object.assign({ source: 'TAP', playerId: pid }, r.pendingBuild); pendingBzOutcomeChoice = null; }
      return done(pid, { tap: id, kind: kind && kind.kind, result: brief(r) });
    },
    free(pid, id) { if (!myTurn(pid)) return done(pid, { error: '自分の番ではない' }); return done(pid, { result: brief(executorMod.tryFreeAction(STATE, INDEX, pid, id)) }); }, // 'A_K' 'B_K' 'C_K' 'Z_K'
    fee(pid) { let n = 0; for (const m of Object.values(STATE.maps)) if (m.feeOwnerId === pid && m.accumulatedFee > 0 && executorMod.collectUsageFee(STATE, INDEX, { playerId: pid }, m.mapId).success) n++; return done(pid, { collectedFrom: n }); },
    untap(pid, ids) { return done(pid, { result: brief(executorMod.resolveUntapChoice(STATE, pid, ids)) }); },
    reaction(pid, use) {
      const c = STATE.pendingChoices.find(c => c.kind === 'TAP_REACTION' && c.playerId === pid);
      if (!c) return done(pid, { error: '反応の選択はない' });
      let r = { success: true, declined: true };
      if (use) r = executorMod.resolveTapReaction(STATE, INDEX, { playerId: pid }, c.context.physicalId, c.context.effect);
      STATE.pendingChoices = STATE.pendingChoices.filter(x => x.id !== c.id);
      return done(pid, { result: brief(r) });
    },
    confirm(yes, allowGameEnd) {
      if (pendingJob007TapPrompt) { const { playerId, dieId, onProceed } = pendingJob007TapPrompt; pendingJob007TapPrompt = null; if (yes) boardMod.useBareTapAbility(STATE, INDEX, { playerId, chosenDieId: dieId }, 'JOB010'); onProceed(); return done(playerId, { confirmed: 'job007' }); }
      if (pendingWhiteOverflowConfirm) { const { onConfirm } = pendingWhiteOverflowConfirm; pendingWhiteOverflowConfirm = null; if (yes) onConfirm(); return done(null, { confirmed: yes }); }
      if (pendingTurnEndWarning) {
        const lastTurn = STATE.round >= 4 && STATE.players.every(p => p.dice.every(d => d.placedMapId || d.passed));
        if (yes && lastTurn && !allowGameEnd) { window.__finalPending = pendingTurnEndWarning.playerId; return JSON.stringify({ FINAL: true, byWarning: true, note: 'この確認に答えるとゲームが終わる。答えずに進行役へ報告' }); }
        const { playerId, feeConversionPlan } = pendingTurnEndWarning; pendingTurnEndWarning = null;
        if (yes) { if (feeConversionPlan) for (const { resource, count } of feeConversionPlan) for (let i = 0; i < count; i++) executorMod.tryFreeAction(STATE, INDEX, playerId, resource + '_K'); advanceTurnIfPossible(STATE, playerId); }
        return done(playerId, { confirmed: yes });
      }
      return done(null, { error: '確認待ちはない' });
    },
    final(pid) { // いまターン終了したらどうなるか（コピーで計算。本物は変えない）
      const c = gameStateMod.cloneState(STATE);
      try { const r = turnFlowMod.endTurn(c, INDEX, pid); if (!r.success) return JSON.stringify({ blocked: r.violations }); if (c.phase !== 'GAME_END' && turnFlowMod.isRoundOver(c)) turnFlowMod.endRound(c, INDEX); } catch (e) { return JSON.stringify({ err: e.message }); }
      const o = { phase: c.phase, gameEnds: c.phase === 'GAME_END' };
      if (o.gameEnds) { o.rank = scoringMod.rankPlayers(c, INDEX); o.quest = c.qstRewardsGranted; }
      return JSON.stringify(o);
    },
    endTurn(pid, allowGameEnd) {
      if (!myTurn(pid)) return done(pid, { error: '自分の番ではない' });
      if (pendingBuildChoice) return done(pid, { error: '建築の選択が残っている（G.build か G.cancel）' });
      if (!turnActionTaken) return done(pid, { error: 'まだ何も置いていない。ターン終了は置いたあとだけ（画面と同じ）。置くか、G.roundPass で残りを全部パスする' });
      const f = JSON.parse(G.final(pid));
      if (f.gameEnds && !allowGameEnd) window.__finalPending = pid;
      if (f.gameEnds && !allowGameEnd) return JSON.stringify({ FINAL: true, note: 'ゲームが終わるターン終了。押さずに進行役へ報告', projection: f });
      attemptAdvanceTurn(STATE, pid);
      return done(pid, { endTurn: true });
    },
    roundPass(pid, allowGameEnd) { if (!myTurn(pid)) return done(pid, { error: '自分の番ではない' }); let f = {}; try { const c = gameStateMod.cloneState(STATE); const pl = c.players.find(p => p.id === pid); for (const d of pl.dice.filter(d => d.placedMapId === null && !d.passed)) boardMod.passDie(c, INDEX, { playerId: pid }, d.id); const r = turnFlowMod.endTurn(c, INDEX, pid); if (r.success && c.phase !== 'GAME_END' && turnFlowMod.isRoundOver(c)) turnFlowMod.endRound(c, INDEX); f = { phase: c.phase, gameEnds: c.phase === 'GAME_END' }; if (f.gameEnds) { f.rank = scoringMod.rankPlayers(c, INDEX); f.quest = c.qstRewardsGranted; } } catch (e) { f = { err: e.message }; } if (f.gameEnds && !allowGameEnd) { window.__finalPending = pid; return JSON.stringify({ FINAL: true, byPass: true, note: 'ゲームが終わるラウンドパス。押さずに進行役へ報告', projection: f }); } handleRoundPassConfirmed(STATE, pid); return done(pid, { roundPass: true }); },
    buildByName(name) { const i = pendingBuildChoice ? pendingBuildChoice.candidates.findIndex(c => nm(face(c)) === name || nm(face(c)).replace(/LV\d$/, '') === name) : -1; return i < 0 ? done(null, { error: '候補に ' + name + ' がない' }) : G.build(i); },
    // --- 終局（進行役用） ---
    async finish() { // 終局画面を閉じて、実績の記録を確かめる
      const t0 = Date.now();
      while (Date.now() - t0 < 60000 && !vis(document.getElementById('life-story-overlay')) && !vis(document.getElementById('game-end-overlay'))) await new Promise(r => setTimeout(r, 500));
      const before = achievementTotalPoints(JSON.parse(localStorage.getItem('diceWpAchievements') || '{}'));
      while (Date.now() - t0 < 30000 && (autoRanking.status === 'saving' || autoRanking.status === 'checking')) await new Promise(r => setTimeout(r, 500));
      lifeStoryDismissed = true; render(STATE);
      await new Promise(r => setTimeout(r, 1500));
      const notice = document.querySelector('.ranking-auto-notice'); // ランキングに入った知らせ（OKを押したのと同じ処理）
      if (notice) { notice.remove(); autoRanking.noticeDone = true; render(STATE); }
      await new Promise(r => setTimeout(r, 2000));
      const pops = ['achievement-popup-overlay', 'unlock-popup-overlay'].map(id => { const e = document.getElementById(id); return vis(e) ? e.innerText.replace(/\s+/g, ' ').slice(0, 300) : null; });
      if (pops[0]) closeAchievementPopup();
      if (pops[1]) closeUnlockPopup();
      await new Promise(r => setTimeout(r, 800));
      if (vis(document.getElementById('ranking-overlay')) && typeof closeRankingOverlay === 'function') closeRankingOverlay();
      const ach = JSON.parse(localStorage.getItem('diceWpAchievements') || '{}');
      return JSON.stringify({ rank: scoringMod.rankPlayers(STATE, INDEX), quest: STATE.qstRewardsGranted, achievementBefore: before, achievementAfter: achievementTotalPoints(ach), pops, locked: Array.from(computeLockedFaceIds()), autoRanking: autoRanking.status, autoRankingRank: autoRanking.rank, autoRankingScore: autoRanking.entry ? autoRanking.entry.totalScore : null });
    },
  };

  // --- 点の内訳の記録（読むだけ。盤面は変えない） ---
  // ゲームは「資源としての VP」（孤児院・パンとサーカス・クエストなど）を出どころを残さずに足していくので、
  // G の操作ごとに前後の VP の差を測り、その操作の名前で記録する。G.vp() で内訳を読む。
  // 手番の終わりの効果（パンとサーカス・クエストなど）はゲームがあとから足すことがあるので、
  // 次の操作の前（と G.vp を読んだとき）に見つかった差は、直前の操作のぶんとして数える。
  const vpNow = () => Object.fromEntries(STATE.players.map(p => [p.id, p.resources.VP || 0]));
  const vpReset = () => { window.__vpLog = { last: vpNow(), items: {}, lastLabel: {}, pend: null, qDone: false }; };
  const vpAdd = (pid, label, d) => { if (!d) return; const L = window.__vpLog; const it = (L.items[pid] = L.items[pid] || {}); it[label] = (it[label] || 0) + d; L.lastLabel[pid] = label; };
  const qstVp = pid => { const g = STATE.qstRewardsGranted; if (!g) return 0; if (typeof g[pid] === 'number') return g[pid]; if (g.vpGranted && typeof g.vpGranted[pid] === 'number') return g.vpGranted[pid]; if (Array.isArray(g)) return g.filter(e => e.playerId === pid).reduce((s, e) => s + (e.vp || e.vpGranted || 0), 0); return 0; };
  const vpSettle = () => { // 前回からの VP の差を、直前の操作（L.pend）の名前で記録する
    const L = window.__vpLog, cur = vpNow(), endNow = STATE.phase === 'GAME_END' && !L.qDone;
    for (const pid in cur) {
      let d = cur[pid] - (L.last[pid] || 0);
      if (endNow) { const q = qstVp(pid); vpAdd(pid, 'クエスト', q); d -= q; }
      if (!d) continue;
      const pd = L.pend;
      if (!pd) vpAdd(pid, '記録外', d);
      else if (pd.cancel) vpAdd(pid, L.lastLabel[pid] || '取り消し', d);
      else vpAdd(pid, pd.actor && pid !== pd.actor ? '他席の行動（' + pd.label + '）' : pd.label, d);
    }
    if (endNow) L.qDone = true;
    L.last = cur;
  };
  const cardNameOf = (pid, key) => { const p = P(pid); const id = p && p.ownedCardPhysicalIds.find(x => x === key || nm(STATE.cards[x].currentFaceId).startsWith(key)); return id ? nm(STATE.cards[id].currentFaceId) : key; };
  const turnEndLabel = (pid, sfx) => { // 手番の終わりに効く札（パンとサーカスなど）を名前に入れる
    let te = []; try { te = P(pid).ownedCardPhysicalIds.map(id => STATE.cards[id].currentFaceId).filter(f => (row(f) || {}).TURNEND).map(nm); } catch (e) {}
    return '手番の終わり' + sfx + (te.length ? '[' + te.join(',') + ']' : '');
  };
  const vpLabel = (name, a) => {
    try {
      switch (name) {
        case 'pickResources': return '資源カード';
        case 'pickCon': return '初期資源（資源カード・性格）';
        case 'pickJob': case 'pickJobReplacement': return 'ジョブ';
        case 'place': { const m = mapOf(a[2]); return '置く:' + (m ? aName(STATE.maps[m]) : a[2]); }
        case 'placeGroup': { const m = mapOf(a[2]); return 'まとめ置き:' + (m ? aName(STATE.maps[m]) : a[2]); }
        case 'build': return '買う:' + (pendingBuildChoice && pendingBuildChoice.candidates[a[0]] ? nm(face(pendingBuildChoice.candidates[a[0]])) : '?');
        case 'buildByName': return '買う:' + a[0];
        case 'tap': return 'タップ:' + cardNameOf(a[0], a[1]);
        case 'free': return '交換';
        case 'fee': return '使用料の回収';
        case 'untap': return '札を戻す';
        case 'reaction': return '反応';
        case 'confirm': return pendingTurnEndWarning ? turnEndLabel(pendingTurnEndWarning.playerId, '') : '確認';
        case 'endTurn': return turnEndLabel(a[0], '');
        case 'roundPass': return turnEndLabel(a[0], '（パス）');
      }
    } catch (e) {}
    return name;
  };
  const actorOf = (name, a) => { if (['place', 'placeGroup', 'tap', 'free', 'fee', 'untap', 'reaction', 'endTurn', 'roundPass', 'pickResources', 'pickCon', 'pickJob', 'pickJobReplacement'].includes(name)) return a[0]; if (name === 'build' || name === 'buildByName') return pendingBuildChoice ? pendingBuildChoice.playerId : null; if (name === 'confirm') return pendingTurnEndWarning ? pendingTurnEndWarning.playerId : (pendingJob007TapPrompt ? pendingJob007TapPrompt.playerId : null); return null; };
  let vpDepth = 0;
  for (const name of ['seats4', 'pickResources', 'pickJob', 'pickJobReplacement', 'pickCon', 'place', 'placeGroup', 'build', 'buildByName', 'cancel', 'tap', 'free', 'fee', 'untap', 'reaction', 'confirm', 'endTurn', 'roundPass']) {
    const orig = G[name];
    G[name] = function (...a) {
      if (vpDepth > 0) return orig.apply(G, a);
      if (name === 'seats4') { vpReset(); return orig.apply(G, a); }
      if (!window.__vpLog) vpReset();
      const L = window.__vpLog;
      let label, actor;
      try { vpSettle(); label = vpLabel(name, a); actor = actorOf(name, a); } catch (e) { return orig.apply(G, a); }
      vpDepth++;
      try { return orig.apply(G, a); } finally {
        vpDepth--;
        try { L.pend = { label, actor, cancel: name === 'cancel' }; vpSettle(); } catch (e) {}
      }
    };
  }
  G.vp = function (pid) { // 点の内訳（いつでも読める。終局前は終局の加点が入っていない）
    if (!window.__vpLog) vpReset();
    try { vpSettle(); } catch (e) {}
    const out = {};
    for (const p of STATE.players) {
      if (pid && p.id !== pid) continue;
      const cards = {}; let cardVp = 0;
      for (const id of p.ownedCardPhysicalIds) { if (id.startsWith('R')) continue; const r = row(STATE.cards[id].currentFaceId) || {}; if (typeof r.VP === 'number' && r.VP) { cards[r.NAME] = (cards[r.NAME] || 0) + r.VP; cardVp += r.VP; } }
      const resVp = p.resources.VP || 0;
      let total = null, con = 0; try { total = scoringMod.computeFinalScore(STATE, INDEX, p.id); } catch (e) {} try { con = scoringMod.conCardVpAdjustment(STATE, INDEX, p.id); } catch (e) {}
      out[p.id] = { total, cardVp, cards, resVp, resItems: Object.fromEntries(Object.entries(window.__vpLog.items[p.id] || {}).filter(([k, v]) => v)), con, other: total === null ? null : total - cardVp - resVp - con, ended: STATE.phase === 'GAME_END' };
    }
    return JSON.stringify(out);
  };
  if (!window.__vpLog) vpReset();
  return 'driver ok';
})()
