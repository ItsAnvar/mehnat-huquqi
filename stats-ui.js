// Full-screen "Bilim statistikasi" renderer & navigation wiring.
// Receives subject data & callbacks so future law subjects can reuse it cleanly.

export function createStatsUI({ engine, getState, actions, icon }) {
  const esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  let activeTab = 'overview';
  let root = null;
  let lastFocus = null;

  const tabs = [
    ['overview', 'Umumiy'],
    ['tests', 'Testlar'],
    ['cases', 'Kazuslar'],
    ['game', 'O‘yin'],
    ['activity', 'Faollik']
  ];

  function barTone(gradeCode) {
    if (gradeCode === 'repeat') return 'weak';
    if (gradeCode === 'fair') return 'fair';
    if (gradeCode === 'none' || gradeCode === 'insufficient') return 'muted';
    return '';
  }

  function ringColor(gradeCode) {
    if (gradeCode === 'repeat') return '#d94c57';
    if (gradeCode === 'fair') return '#d98a1f';
    if (gradeCode === 'none' || gradeCode === 'insufficient') return '#9fb0bc';
    return 'var(--green)';
  }

  function topicPctHtml(t) {
    if (t.answered === 0) return '<span class="stTopicPct muted">Hali ishlanmagan</span>';
    if (t.reliableTotal === 0) return '<span class="stTopicPct muted">Eski ziddiyatli natija</span>';
    const cls = barTone(t.grade.code);
    return `<span class="stTopicPct ${cls}">${t.accuracyPct}%</span>`;
  }

  function topicRow(t, showButton) {
    const tone = barTone(t.grade.code);
    const barW = t.reliableTotal > 0 ? t.accuracyPct : 0;
    const statusParts = [`${t.answered}/${t.total} ishlangan`];
    if (t.reliableTotal > 0) statusParts.push(`${t.correct} to‘g‘ri`);
    if (t.unmastered > 0) statusParts.push(`${t.unmastered} xato`);
    if (t.ambiguous > 0) statusParts.push(`${t.ambiguous} ziddiyatli`);
    if (t.legacyFixed > 0) statusParts.push(`${t.legacyFixed} eski tuzatilgan`);
    const gradeText = t.answered > 0 && t.grade.code === 'insufficient'
      ? 'Baholash uchun ma’lumot yetarli emas'
      : t.grade.label;
    return `<div class="stTopicRow">
      <div class="stTopicTop">
        <span class="stTopicName">${esc(t.name)}</span>
        ${topicPctHtml(t)}
      </div>
      <div class="stBar" role="progressbar" aria-valuenow="${barW}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(t.name)} aniqligi">
        <i class="${tone}" style="width:${barW}%"></i>
      </div>
      <div class="stTopicMeta">
        <div>
          <span>${statusParts.join(' · ')}</span>
          <span class="stTopicGrade">${esc(gradeText)}</span>
        </div>
        ${showButton ? `<button class="stMiniBtn" data-go-topic="${t.id}">Mavzuni ochish</button>` : ''}
      </div>
    </div>`;
  }

  function recActionCard(item) {
    const attr = item.kind === 'topic' ? `data-go-topic="${item.id}"`
      : item.kind === 'case' ? `data-go-case="${item.id}"`
      : item.kind === 'game' ? 'data-go-game="1"'
      : 'data-go-mistakes="1"';
    return `<div class="stRecCard">
      <div><strong>${esc(item.title)}</strong><small>${esc(item.reason)}</small></div>
      <button class="primary" ${attr}>${esc(item.buttonLabel)}${icon('right')}</button>
    </div>`;
  }

  function renderOverview(data) {
    const { tests, cases, activity, recommendations } = data;
    const accLabel = tests.reliableTotal > 0 ? `${tests.currentAccuracy}%` : '—';
    const accPct = tests.reliableTotal > 0 ? tests.currentAccuracy : 0;
    const caseTotalStarted = cases.doneCases + cases.inProgressCases;

    const previewTopics = [...tests.topics]
      .sort((a, b) => Number(b.answered > 0) - Number(a.answered > 0) || b.answered - a.answered || a.id - b.id)
      .slice(0, 6);

    const legacyNotes = [];
    if (tests.ambiguous > 0) legacyNotes.push(`${tests.ambiguous} ta savolda eski sessiyalar orasida ziddiyatli javob bor (vaqti noma’lum, alohida saqlanmoqda).`);
    if (tests.legacyFixed > 0) legacyNotes.push(`${tests.legacyFixed} ta savol eski sessiyada xato bo‘lib, yangilanishdan oldin «Xatolarim»dan chiqarilgan.`);

    return `
      <section class="stCard stHero">
        <div class="stRing" style="--pct:${accPct}%;--ringColor:${ringColor(tests.overallGrade.code)}">
          <div>
            <div class="stRingVal">${accLabel}</div>
            <div class="stRingLbl">Joriy aniqlik</div>
          </div>
        </div>
        <div class="stGrade ${tests.overallGrade.tone}">${esc(tests.overallGrade.label)}</div>
        <div class="stGrid2" style="margin-top:16px">
          <div class="stStatTile">
            <b>${tests.answered}/${tests.total}</b>
            <span>Testlar qamrovi</span>
          </div>
          <div class="stStatTile">
            <b>${cases.doneCases}/${cases.totalCases}</b>
            <span>Kazuslar yakunlangan</span>
            ${cases.inProgressCases ? `<small>+${cases.inProgressCases} jarayonda</small>` : ''}
          </div>
          <div class="stStatTile neutral">
            <b>${activity.activeDaysCount} kun</b>
            <span>Faol kunlar</span>
            ${activity.currentStreak ? `<small>${activity.currentStreak} kun ketma-ket</small>` : ''}
          </div>
          <div class="stStatTile ${tests.unmastered ? 'warn' : ''}">
            <b>${tests.unmastered} ta</b>
            <span>O‘zlashtirilmagan xato</span>
          </div>
        </div>
        ${caseTotalStarted === 0 && tests.answered === 0 ? '<p class="stNote" style="margin-top:14px">Hali ishlangan mashq yo‘q. Test yoki kazus yechishni boshlaganingizda barcha ko‘rsatkichlar shu yerda avtomatik shakllanadi.</p>' : ''}
        ${legacyNotes.length ? `<p class="stNote" style="margin-top:12px">${legacyNotes.map(esc).join(' ')}</p>` : ''}
      </section>

      <section class="stCard">
        <div class="stCardHead">
          <h3>Mavzular bo‘yicha natijalar</h3>
          <button class="stMiniBtn" data-switch-tab="tests">Barchasi (${tests.topics.length})</button>
        </div>
        <div class="stBarList">
          ${previewTopics.map(t => topicRow(t, false)).join('')}
        </div>
      </section>

      <section class="stCard">
        <h3>Tavsiya etilgan mashqlar</h3>
        ${recommendations.actionQueue.length
          ? recommendations.actionQueue.map(recActionCard).join('')
          : '<p class="stEmpty">Hozircha alohida tavsiya yo‘q. Yangi mavzu yoki kazusni davom ettiring.</p>'}
      </section>
    `;
  }

  function renderTests(data) {
    const { tests, recommendations } = data;
    const firstVal = tests.firstTotal > 0 ? `${tests.firstAttemptAccuracy}%` : '—';
    const currVal = tests.reliableTotal > 0 ? `${tests.currentAccuracy}%` : '—';

    return `
      <section class="stCard">
        <h3>Test ko‘rsatkichlari</h3>
        <div class="stGrid2">
          <div class="stStatTile">
            <b>${firstVal}</b>
            <span>Birinchi urinishdagi aniqlik</span>
            <small>${tests.firstTotal ? `${tests.firstCorrect}/${tests.firstTotal} savol` : 'Yangilanishdan boshlab yig‘iladi'}</small>
          </div>
          <div class="stStatTile">
            <b>${currVal}</b>
            <span>Joriy aniqlik</span>
            <small>${tests.correct}/${tests.reliableTotal} tasdiqlangan</small>
          </div>
          <div class="stStatTile neutral">
            <b>${tests.coveragePct}%</b>
            <span>Umumiy qamrov</span>
            <small>${tests.answered}/${tests.total} noyob savol</small>
          </div>
          <div class="stStatTile">
            <b>${tests.fixedByRetry} ta</b>
            <span>Takrorlash bilan tuzatilgan</span>
            ${tests.legacyFixed ? `<small>+${tests.legacyFixed} eski (noma’lum)</small>` : ''}
          </div>
          <div class="stStatTile ${tests.unmastered ? 'warn' : ''}">
            <b>${tests.unmastered} ta</b>
            <span>Hali o‘zlashtirilmagan</span>
          </div>
          <div class="stStatTile neutral">
            <b>${tests.scenarioAnswered}/${tests.scenarioTotal}</b>
            <span>Vaziyatli savollar</span>
          </div>
        </div>
        ${tests.ambiguous > 0 ? `<p class="stNote" style="margin-top:12px"><b>${tests.ambiguous} ta savol</b> eski sessiyalarda har xil javob bilan saqlangan. Ularning vaqt ketma-ketligi noma’lum bo‘lgani uchun joriy aniqlikka taxminan qo‘shilmadi.</p>` : ''}
      </section>

      ${recommendations.strongTopics.length || recommendations.weakTopics.length ? `
      <section class="stCard">
        <h3>Kuchli va sust mavzular</h3>
        <div class="stGrid2">
          <div>
            <small style="color:var(--green);font-weight:700;margin-bottom:6px">Eng kuchli mavzular</small>
            ${recommendations.strongTopics.length
              ? recommendations.strongTopics.map(t => `<div class="stSectionRow"><span>${esc(t.name)}</span><b>${t.accuracyPct}%</b></div>`).join('')
              : '<p class="stNote">Hali yetarli ma’lumot yo‘q.</p>'}
          </div>
          <div>
            <small style="color:var(--bad);font-weight:700;margin-bottom:6px">Sust mavzular</small>
            ${recommendations.weakTopics.length
              ? recommendations.weakTopics.map(t => `<div class="stSectionRow"><span>${esc(t.name)}</span><b>${t.accuracyPct}%</b></div>`).join('')
              : '<p class="stNote">Sust mavzu aniqlanmadi.</p>'}
          </div>
        </div>
      </section>` : ''}

      <section class="stCard">
        <h3>Barcha ${tests.topics.length} ta mavzu</h3>
        <p class="stNote" style="margin-bottom:12px">Baholash: 90–100% A’lo · 75–89% Yaxshi · 60–74% Qoniqarli · 0–59% Takrorlash zarur. ${data.minTopicSample} tadan kam tasdiqlangan savol bo‘lsa qat’iy baho berilmaydi.</p>
        <div class="stBarList">
          ${tests.topics.map(t => topicRow(t, true)).join('')}
        </div>
      </section>

      <section class="stCard">
        <div class="stCardHead">
          <h3>Eng ko‘p xato qilingan savollar</h3>
          ${tests.unmastered ? `<button class="stMiniBtn" data-go-mistakes="1">Xatolarimni ochish</button>` : ''}
        </div>
        ${recommendations.mostMissedQuestions.length
          ? recommendations.mostMissedQuestions.map(q => `
            <div class="stMissedItem">
              <strong>${esc(q.q)}</strong>
              <div class="stMissedMeta">
                <span>${esc(q.topicName)}${q.scenario ? ' · Vaziyatli' : ''}</span>
                <span class="${q.unresolved ? 'bad' : ''}">${q.unresolved ? 'O‘zlashtirilmagan' : 'Tuzatilgan'}</span>
                ${q.wrongCount > 0 ? `<span>Xato: ${q.wrongCount} marta</span>` : ''}
              </div>
            </div>`).join('')
          : '<p class="stEmpty">Hozircha xato qilingan savol yo‘q.</p>'}
      </section>
    `;
  }

  function renderCases(data) {
    const { cases, recommendations } = data;
    const defAccLabel = cases.answeredDefs > 0 ? `${cases.firstAttemptDefs}/${cases.answeredDefs}` : '—';
    const defAvgLabel = cases.answeredDefs > 0 ? `${cases.avgDefAttempts}` : '—';

    return `
      <section class="stCard">
        <h3>Kazuslar holati (${cases.totalCases} ta)</h3>
        <div class="stGrid2">
          <div class="stStatTile">
            <b>${cases.doneCases}</b>
            <span>Yakunlangan kazuslar</span>
          </div>
          <div class="stStatTile neutral">
            <b>${cases.inProgressCases}</b>
            <span>Boshlangan, tugallanmagan</span>
          </div>
          <div class="stStatTile neutral">
            <b>${cases.notStartedCases}</b>
            <span>Hali boshlanmagan</span>
          </div>
          <div class="stStatTile">
            <b>${cases.masteryPct}%</b>
            <span>${cases.totalTests} ta test o‘zlashtirish</span>
            <small>${cases.correctTests}/${cases.totalTests} to‘g‘ri · ${cases.answeredTests} ishlangan</small>
          </div>
        </div>
        ${cases.revisedCases ? `<p class="stNote" style="margin-top:12px">${cases.revisedCases} ta kazus savollar yangilangani sabab qayta ochilgan.</p>` : ''}
      </section>

      <section class="stCard">
        <h3>Ildizlar va huquqiy normalar</h3>
        <div class="stGrid2">
          <div class="stStatTile">
            <b>${cases.independentRoots}</b>
            <span>Mustaqil topilgan ildizlar</span>
            <small>Jami ${cases.totalRoots} ta ildizdan</small>
          </div>
          <div class="stStatTile neutral">
            <b>${cases.helpRoots}</b>
            <span>Yordam bilan topilgan</span>
          </div>
          <div class="stStatTile ${cases.wrongClicks ? 'warn' : 'neutral'}">
            <b>${cases.wrongClicks}</b>
            <span>Noto‘g‘ri iboralar</span>
          </div>
          <div class="stStatTile">
            <b>${defAccLabel}</b>
            <span>1-urinishda to‘g‘ri normalar</span>
            ${cases.answeredDefs ? `<small>${cases.firstAttemptDefPct}% · o‘rtacha ${defAvgLabel} urinish</small>` : '<small>Hali ta’rif ishlanmagan</small>'}
          </div>
        </div>
      </section>

      <section class="stCard">
        <h3>Uchta kompetensiya bo‘yicha tahlil</h3>
        ${cases.competencies.map(c => {
          const tone = barTone(c.grade.code);
          const accText = c.answered > 0 ? `${c.accuracyPct}%` : '—';
          return `<div class="stComp">
            <div class="stCompHead">
              <div><strong>${esc(c.title)}</strong><small>${esc(c.desc)}</small></div>
              <span class="stGrade ${c.grade.tone}" style="margin-top:0">${esc(c.answered > 0 && c.grade.code === 'insufficient' ? 'Yetarli emas' : c.grade.label)}</span>
            </div>
            <div class="stCompLine">
              <span>Qamrov</span>
              <div class="stBar"><i style="width:${c.coveragePct}%"></i></div>
              <b>${c.answered}/${c.total}</b>
            </div>
            <div class="stCompLine">
              <span>Aniqlik</span>
              <div class="stBar"><i class="${tone}" style="width:${c.answered > 0 ? c.accuracyPct : 0}%"></i></div>
              <b>${accText}</b>
            </div>
          </div>`;
        }).join('')}
      </section>

      <section class="stCard">
        <h3>Eng murakkab kazuslar</h3>
        ${recommendations.hardCases.length
          ? recommendations.hardCases.map(hc => `
            <div class="stTopicRow">
              <div class="stTopicTop">
                <span class="stTopicName">${hc.id}-kazus · ${esc(hc.title)}</span>
                <button class="stMiniBtn" data-go-case="${hc.id}">Ochish</button>
              </div>
              <div class="stTopicMeta">
                <span>${hc.wrongTests} ta xato test · ${hc.helpRoots} yordam · ${hc.wrongClicks} ortiqcha tanlov${hc.retries ? ` · ${hc.retries} qayta yechish` : ''}</span>
              </div>
            </div>`).join('')
          : '<p class="stEmpty">Hali murakkab kazus aniqlanmadi. Kazuslarni yechishni boshlang.</p>'}
      </section>

      ${cases.priorHistory.length ? `
      <section class="stCard">
        <h3>Qayta ishlashdan oldingi natijalar</h3>
        ${cases.priorHistory.map(p => `
          <div class="stDayRow">
            <div><strong>${p.id}-kazus · ${esc(p.title)}</strong><small>${p.retries} marta qayta ishlangan · Eng yaxshi: ${p.bestRight}/${p.prevTotal}</small></div>
            <div class="stDayRight">${p.prevRight}/${p.prevTotal}<small>oldingi</small></div>
          </div>`).join('')}
      </section>` : ''}
    `;
  }

  function renderGame(data) {
    const { game } = data;
    return `
      <section class="stCard stHero">
        <div class="stRing" style="--pct:${game.best}%;--ringColor:${game.best >= 75 ? 'var(--green)' : game.best >= 50 ? '#d98a1f' : '#9fb0bc'}">
          <div>
            <div class="stRingVal">${game.best}</div>
            <div class="stRingLbl">Eng yaxshi / 100</div>
          </div>
        </div>
        <h3>Atamalar bellashuvi</h3>
        <div class="stGrid2" style="margin-top:14px">
          <div class="stStatTile neutral">
            <b>${game.rounds}</b>
            <span>Yakunlangan turlar</span>
            <small>${game.fullRounds} to‘liq · ${game.practiceRounds} xatolar</small>
          </div>
          <div class="stStatTile neutral">
            <b>${game.rounds ? game.avgPoints : '—'}</b>
            <span>O‘rtacha ball</span>
            <small>${game.totalTerms} ta atama bazada</small>
          </div>
          <div class="stStatTile">
            <b>${game.defTotal ? `${game.defPct}%` : '—'}</b>
            <span>Ta’rif tanlash</span>
            <small>${game.defTotal ? `${game.defHit}/${game.defTotal}` : 'Hali qayd etilmagan'}</small>
          </div>
          <div class="stStatTile">
            <b>${game.sitTotal ? `${game.sitPct}%` : '—'}</b>
            <span>Vaziyatdan topish</span>
            <small>${game.sitTotal ? `${game.sitHit}/${game.sitTotal}` : 'Hali qayd etilmagan'}</small>
          </div>
        </div>
        ${!game.rounds ? '<p class="stNote" style="margin-top:14px">Turlar bo‘yicha batafsil natija ushbu yangilanishdan boshlab yig‘iladi. Oldingi eng yaxshi ball saqlanadi.</p>' : ''}
        <button class="primary wide" data-go-game="1" style="margin-top:16px">O‘yinni boshlash${icon('right')}</button>
      </section>
    `;
  }

  function renderActivity(data) {
    const { activity } = data;
    const maxActions = Math.max(1, ...activity.last14.map(d => d.actions));

    return `
      <section class="stCard">
        <div class="stCardHead">
          <h3>Faollik xulosasi</h3>
          <small style="color:var(--muted)">Asia/Tashkent (UTC+5)</small>
        </div>
        <div class="stGrid2">
          <div class="stStatTile">
            <b>${activity.currentStreak} kun</b>
            <span>Ketma-ket shug‘ullangan</span>
            <small>Eng uzun: ${activity.longestStreak} kun</small>
          </div>
          <div class="stStatTile neutral">
            <b>${activity.activeDaysCount} kun</b>
            <span>Jami faol kunlar</span>
            <small>Boshlanish: ${esc(activity.startLabel)}</small>
          </div>
          <div class="stStatTile neutral">
            <b>${esc(actions.formatDuration(activity.totalActiveSec))}</b>
            <span>Faol o‘quv vaqti</span>
          </div>
          <div class="stStatTile neutral">
            <b>${activity.totalRetries}</b>
            <span>Takroriy urinishlar</span>
            <small>Test: ${activity.testRetries} · Kazus: ${activity.caseRetries}</small>
          </div>
        </div>
        <div style="margin-top:14px">
          <div class="stSectionRow"><span>Oxirgi faollik sanasi</span><b>${esc(activity.lastLabel)}</b></div>
          <div class="stSectionRow"><span>Testlardagi vaqt</span><b>${esc(actions.formatDuration(activity.testSec))}</b></div>
          <div class="stSectionRow"><span>Kazuslardagi vaqt</span><b>${esc(actions.formatDuration(activity.caseSec))}</b></div>
          <div class="stSectionRow"><span>O‘yindagi vaqt</span><b>${esc(actions.formatDuration(activity.gameSec))}</b></div>
          <div class="stSectionRow"><span>Xatolarim orqali tuzatilgan</span><b>${activity.xatolarFixed} / ${activity.xatolarAttempts}</b></div>
        </div>
      </section>

      <section class="stCard">
        <h3>Oxirgi 14 kun</h3>
        <div class="stChart" role="img" aria-label="Oxirgi 14 kunlik faollik grafigi">
          ${activity.last14.map(d => {
            const h = d.beforeStart ? 18 : d.actions > 0 ? Math.max(16, Math.round((d.actions * 100) / maxActions)) : 8;
            const cls = d.beforeStart ? 'pre' : d.active ? 'active' : '';
            return `<div class="stCol" title="${esc(d.label)}: ${d.beforeStart ? 'yangilanishdan oldin' : d.actions + ' ta harakat'}">
              <div class="stColBar ${cls}" style="height:${h}%"></div>
              <span>${d.label.slice(0, 2)}</span>
            </div>`;
          }).join('')}
        </div>
        <p class="stNote" style="margin-top:12px">Kunlik tarix <b>${esc(activity.startLabel)}</b> sanasidan boshlab yig‘iladi. Chiziqli (bo‘sh) ustunlar yangilanishdan oldingi kunlarni bildiradi — soxta tarix yaratilmaydi.</p>
      </section>

      <section class="stCard">
        <h3>Kunlar kesimida</h3>
        ${activity.dailyRows.length
          ? activity.dailyRows.map(r => `
            <div class="stDayRow">
              <div>
                <strong>${esc(r.label)}</strong>
                <small>Test: ${r.testAnswers} (${r.testCorrect} to‘g‘ri / ${r.testWrong} xato) · Kazus: ${r.caseActions} · O‘yin: ${r.gameRounds}</small>
              </div>
              <div class="stDayRight">${esc(actions.formatDuration(r.activeSec))}<small>${r.testRetries ? r.testRetries + ' takror' : 'faol'}</small></div>
            </div>`).join('')
          : '<p class="stEmpty">Hali qayd etilgan kunlik faollik yo‘q. Mashqni boshlaganingizda bugungi kun qo‘shiladi.</p>'}
      </section>
    `;
  }

  function render() {
    if (!root) return;
    const data = engine.compute(getState());
    const tabBtns = root.querySelectorAll('.stTab');
    tabBtns.forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === activeTab)));
    const panel = root.querySelector('#stPanel');
    if (!panel) return;
    panel.innerHTML =
      activeTab === 'tests' ? renderTests(data)
      : activeTab === 'cases' ? renderCases(data)
      : activeTab === 'game' ? renderGame(data)
      : activeTab === 'activity' ? renderActivity(data)
      : renderOverview(data);
    if(activeTab==='overview'){
      const study=getState().study;
      const scores=Object.values(study?.scores||{}).filter(x=>x?.r>=1&&x.r<=5);
      const strong=scores.filter(x=>x.r>=4).length;
      const last=study?.lastExam?.sum;
      panel.insertAdjacentHTML('beforeend',`<section class="stCard"><h3>Sessiya · mashqlar</h3>
        <p>${scores.length} / 200 ta savol baholandi. ${strong} tasi yaxshi yoki mukammal, ${scores.length-strong} tasi takrorlashga belgilangan.</p>
        ${Number.isInteger(study?.ticketScore)?'<p>Oxirgi bilet · '+study.ticketScore+' / 100</p>':Number.isInteger(last)?'<p>Avvalgi yozma bilet · '+last+' / 20</p>':''}</section>`);
    }

    animateResults(panel);
    panel.querySelectorAll('[data-switch-tab]').forEach(b => {
      b.onclick = () => { activeTab = b.dataset.switchTab; render(); root.querySelector('.stScroll').scrollTop = 0; };
    });
    panel.querySelectorAll('[data-go-topic]').forEach(b => {
      b.onclick = () => { close(); actions.openTopic(Number(b.dataset.goTopic)); };
    });
    panel.querySelectorAll('[data-go-case]').forEach(b => {
      b.onclick = () => { close(); actions.openCase(Number(b.dataset.goCase)); };
    });
    panel.querySelectorAll('[data-go-mistakes]').forEach(b => {
      b.onclick = () => { close(); actions.openMistakes(); };
    });
    panel.querySelectorAll('[data-go-game]').forEach(b => {
      b.onclick = () => { close(); actions.openGame(); };
    });
  }

  function mount() {
    if (root) return root;
    root = document.createElement('section');
    root.id = 'statsPage';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Bilim statistikasi');
    root.innerHTML = `
      <div class="stTop">
        <div class="stTopInner">
          <button class="stBack" id="stCloseBtn" aria-label="Orqaga">${icon('left')}</button>
          <div class="stTopTitle">
            <h2>Bilim statistikasi</h2>
            <small>Individual natijalar va tavsiyalar</small>
          </div>
        </div>
      </div>
      <div class="stTabs" role="tablist" aria-label="Statistika bo‘limlari">
        <div class="stTabsInner">
          ${tabs.map(([k, l]) => `<button class="stTab" role="tab" data-tab="${k}" aria-selected="${k === activeTab}">${l}</button>`).join('')}
        </div>
      </div>
      <div class="stScroll"><div class="stContent" id="stPanel"></div></div>
    `;
    document.body.appendChild(root);
    root.querySelector('#stCloseBtn').onclick = close;
    root.querySelectorAll('.stTab').forEach(b => {
      b.onclick = () => { activeTab = b.dataset.tab; render(); root.querySelector('.stScroll').scrollTop = 0; };
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && root && !root.hidden) close();
    });
    return root;
  }

  function open(tab = 'overview') {
    mount();
    lastFocus = document.activeElement;
    activeTab = tabs.some(([k]) => k === tab) ? tab : 'overview';
    root.hidden = false;
    document.body.classList.add('statsOpen');
    render();
    root.querySelector('.stScroll').scrollTop = 0;
    root.querySelector('#stCloseBtn').focus({ preventScroll: true });
    actions.onToggle?.(true);
  }

  function close() {
    if (!root || root.hidden) return;
    root.hidden = true;
    document.body.classList.remove('statsOpen');
    actions.onToggle?.(false);
    if (lastFocus?.focus) lastFocus.focus({ preventScroll: true });
  }

  function isOpen() {
    return !!(root && !root.hidden);
  }

  return { open, close, isOpen, refresh: render };
}
