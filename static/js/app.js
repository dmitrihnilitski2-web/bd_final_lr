const ICONS = {
    goal: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"></path></svg>`,
    assist: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5l7 7-7 7M5 5l7 7-7 7"></path></svg>`,
    card: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="3" width="12" height="18" rx="2"></rect></svg>`,
    plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`
};

let currentMatchIdForEvent = null;

document.addEventListener('DOMContentLoaded', () => {
    initLuxuryApp();

    const posFilter = document.getElementById('position-filter');
    if (posFilter) {
        posFilter.addEventListener('change', (e) => loadPlayers(e.target.value));
    }
});

async function initLuxuryApp() {
    console.log("[System] Ініціалізація платформи...");
    await loadTeams();
    await loadPlayers();
    await loadMatches();
    await loadTopScorers();
}

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.style.display = 'none');

    const target = document.getElementById(`section-${tabId}`);
    if (target) target.style.display = 'block';

    document.querySelectorAll('.side-item').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.querySelector(`.side-item[onclick*="${tabId}"]`);
    if (activeBtn) activeBtn.classList.add('active');

    if (tabId === 'matches') loadMatches();
    if (tabId === 'players') {
        loadPlayers(document.getElementById('position-filter').value);
        loadTopScorers();
    }
}

async function loadTeams() {
    try {
        const res = await fetch('/api/teams');
        const teams = await res.json();

        const container = document.getElementById('teams-container');
        const playerSelect = document.getElementById('new-player-team');
        const homeSelect = document.getElementById('match-home-team');
        const awaySelect = document.getElementById('match-away-team');

        if (container) container.innerHTML = '';

        [playerSelect, homeSelect, awaySelect].forEach(sel => {
            if (sel) sel.innerHTML = '<option value="" disabled selected>Оберіть спортивний клуб...</option>';
        });

        teams.forEach(team => {
            if (container) {
                container.innerHTML += `
                    <div class="luxury-card team-widget">
                        <div class="panel-header-icon" style="margin-bottom: 1rem;">
                            <div class="logo-icon" style="width: 12px; height: 12px; border-radius: 50%;"></div>
                            <span class="label-muted" style="margin-left: -5px;">Активна організація</span>
                        </div>
                        <h3 style="font-size: 1.4rem; margin-bottom: 5px;">${team.name}</h3>
                        <p class="text-secondary" style="font-size: 0.9rem;">📍 ${team.city} · ${team.stadium}</p>
                        <div style="margin-top: 1.5rem; display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted);">
                            <span>Тренер: <strong style="color: var(--text-primary);">${team.coach}</strong></span>
                            <span>Засн. ${team.founded_year}</span>
                        </div>
                    </div>
                `;
            }
            [playerSelect, homeSelect, awaySelect].forEach(sel => {
                if (sel) sel.add(new Option(team.name, team.id));
            });
        });
    } catch (e) { console.error(e); }
}

async function createNewTeam() {
    const data = {
        name: document.getElementById('new-team-name').value.trim(),
        city: document.getElementById('new-team-city').value.trim(),
        stadium: document.getElementById('new-team-stadium').value.trim(),
        coach: document.getElementById('new-team-coach').value.trim(),
        founded_year: parseInt(document.getElementById('new-team-year').value)
    };

    if (!data.name || isNaN(data.founded_year)) {
        return alert("Системне повідомлення: Введіть коректну назву клубу та рік.");
    }

    try {
        const res = await fetch('/api/teams/add', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });

        if (res.ok) {
            ['new-team-name', 'new-team-city', 'new-team-stadium', 'new-team-coach', 'new-team-year'].forEach(id => document.getElementById(id).value = '');
            await loadTeams();
        }
    } catch (e) { console.error(e); }
}

async function loadPlayers(position = "Всі") {
    try {
        const res = await fetch(`/api/players?position=${position}`);
        const players = await res.json();
        const tbody = document.getElementById('players-table-body');
        if (!tbody) return;

        tbody.innerHTML = '';
        players.forEach(p => {
            const s = p.season_stats;
            
            const injuredBadge = p.is_injured ? `<span style="color: #ef4444; font-size: 0.75rem; font-weight: bold; margin-left: 8px;">🚑 ТРАВМА</span>` : '';
            const statusBadge = p.status === 'active' ? `<span style="color: var(--success); font-size: 0.7rem; text-transform: uppercase; letter-spacing: 1px;">Активний</span>` : `<span style="color: var(--text-muted); font-size: 0.7rem; text-transform: uppercase; letter-spacing: 1px;">${p.status}</span>`;
            
            const skillsHtml = (p.skills && p.skills.length > 0) 
                ? `<div style="display: flex; gap: 4px; margin-top: 6px; flex-wrap: wrap;">${p.skills.map(sk => `<span style="background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px; font-size: 0.65rem; color: var(--text-secondary);">${sk}</span>`).join('')}</div>`
                : '';
                
            let contractDateStr = "Невідомо";
            if (p.contract_date) {
                const cd = new Date(p.contract_date);
                contractDateStr = isNaN(cd) ? "Невідомо" : cd.toLocaleDateString('uk-UA');
            }

            tbody.innerHTML += `
                <tr class="luxury-row">
                    <td>
                        <div style="display: flex; flex-direction: column;">
                            <div style="display: flex; align-items: center;">
                                <span style="font-weight: 600; font-size: 1rem;">${p.full_name}</span>
                                ${injuredBadge}
                            </div>
                            <span style="font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">#${p.jersey_number} · ${p.team_name} · ${statusBadge}</span>
                            <span style="font-size: 0.7rem; color: var(--text-muted); margin-top: 2px;">Контракт: ${contractDateStr}</span>
                            ${skillsHtml}
                        </div>
                    </td>
                    <td>
                        <span style="background: var(--border); padding: 4px 10px; border-radius: 6px; font-size: 0.75rem; font-weight: 600;">${p.position}</span>
                    </td>
                    <td style="font-size: 1.1rem; font-weight: 700; color: var(--text-primary);">${s.matches_played || 0}</td>
                    <td style="font-size: 1.1rem; font-weight: 700; color: var(--accent);">${s.goals}</td>
                    <td>${s.assists}</td>
                    <td style="color: var(--accent); font-weight: 600;">${s.yellow_cards}</td>
                    <td>
                        <div style="display: flex; gap: 8px; justify-content: flex-end;">
                            <div style="display: flex; align-items: center; background: rgba(255,255,255,0.05); border-radius: 8px; overflow: hidden; border: 1px solid var(--border);">
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 28px; height: 32px;" title="Відняти матч" onclick="quickPlayerUpdate('${p.full_name}', 'matches_played', -1)">−</button>
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 32px; height: 32px; border-left: 1px solid var(--border); color: var(--text-primary); font-size: 0.7rem; font-weight: 700;" title="Додати матч" onclick="quickPlayerUpdate('${p.full_name}', 'matches_played', 1)">M</button>
                            </div>
                            <div style="display: flex; align-items: center; background: rgba(255,255,255,0.05); border-radius: 8px; overflow: hidden; border: 1px solid var(--border);">
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 28px; height: 32px;" title="Відняти гол" onclick="quickPlayerUpdate('${p.full_name}', 'goals', -1)">−</button>
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 32px; height: 32px; border-left: 1px solid var(--border); color: var(--text-primary);" title="Додати гол" onclick="quickPlayerUpdate('${p.full_name}', 'goals', 1)">${ICONS.goal}</button>
                            </div>
                            <div style="display: flex; align-items: center; background: rgba(255,255,255,0.05); border-radius: 8px; overflow: hidden; border: 1px solid var(--border);">
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 28px; height: 32px;" title="Відняти асист" onclick="quickPlayerUpdate('${p.full_name}', 'assists', -1)">−</button>
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 32px; height: 32px; border-left: 1px solid var(--border); color: var(--text-primary);" title="Додати асист" onclick="quickPlayerUpdate('${p.full_name}', 'assists', 1)">${ICONS.assist}</button>
                            </div>
                            <div style="display: flex; align-items: center; background: rgba(255,255,255,0.05); border-radius: 8px; overflow: hidden; border: 1px solid var(--border);">
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 28px; height: 32px;" title="Відняти картку" onclick="quickPlayerUpdate('${p.full_name}', 'yellow_cards', -1)">−</button>
                                <button class="btn-stat" style="border: none; border-radius: 0; width: 32px; height: 32px; border-left: 1px solid var(--border); color: var(--text-primary);" title="Додати картку" onclick="quickPlayerUpdate('${p.full_name}', 'yellow_cards', 1)">${ICONS.card}</button>
                            </div>
                        </div>
                    </td>
                </tr>
            `;
        });
    } catch (e) { console.error(e); }
}

async function createNewPlayer() {
    const skills = document.getElementById('new-player-skills').value;
    const teamId = document.getElementById('new-player-team').value;

    if (!teamId) return alert("Помилка: Оберіть клуб для контракту.");

    const data = {
        full_name: document.getElementById('new-player-name').value.trim(),
        team_id: teamId,
        position: document.getElementById('new-player-position').value,
        jersey_number: parseInt(document.getElementById('new-player-number').value),
        skills: skills ? skills.split(',').map(i => i.trim()) : []
    };

    if (!data.full_name || isNaN(data.jersey_number)) return;

    try {
        const res = await fetch('/api/players/add', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });

        if (res.ok) {
            ['new-player-name', 'new-player-number', 'new-player-skills'].forEach(id => document.getElementById(id).value = '');
            loadPlayers(document.getElementById('position-filter').value);
            loadTopScorers();
        }
    } catch (e) { console.error(e); }
}

async function loadMatches() {
    try {
        const [res, pRes] = await Promise.all([fetch('/api/matches'), fetch('/api/players')]);
        const matches = await res.json();
        const players = await pRes.json();
        
        const playerDict = {};
        players.forEach(p => playerDict[p.id] = p.full_name);

        const grid = document.getElementById('matches-grid');
        if (!grid) return;

        grid.innerHTML = '';
        matches.forEach(m => {
            const dateObj = new Date(m.date);
            const dateStr = dateObj.toLocaleString('uk-UA', { day: '2-digit', month: 'short' });
            const timeStr = dateObj.toLocaleString('uk-UA', { hour: '2-digit', minute: '2-digit' });

            const isCompleted = m.status === 'completed';
            const statusColor = isCompleted ? '#10b981' : 'var(--text-muted)';
            const statusText = isCompleted ? 'МАТЧ ЗАВЕРШЕНО' : 'ОЧІКУЄТЬСЯ';

            let eventsHtml = '';
            if (m.events && m.events.length > 0) {
                const sortedEvents = m.events.sort((a,b) => a.minute - b.minute);
                eventsHtml = '<div style="margin-top: 1rem; border-top: 1px dashed var(--border); padding-top: 1rem; font-size: 0.8rem; color: var(--text-secondary); width: 100%; display: flex; flex-direction: column; gap: 6px;">';
                sortedEvents.forEach(e => {
                    const pName = playerDict[e.player_id] || "Невідомий гравець";
                    let icon = '';
                    let color = 'var(--text-secondary)';
                    if (e.type === 'goal') { icon = '⚽'; color = 'var(--text-primary)'; }
                    if (e.type === 'assist') icon = '👟';
                    if (e.type === 'yellow_card') { icon = '🟨'; color = '#eab308'; }
                    eventsHtml += `<div style="display: flex; gap: 8px; align-items: center; color: ${color};"><strong style="min-width: 25px;">${e.minute}'</strong> <span>${icon}</span> <span>${pName}</span></div>`;
                });
                eventsHtml += '</div>';
            }

            grid.innerHTML += `
                <div class="luxury-card" style="display: flex; flex-direction: column;">
                    <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 1.5rem;">
                        <span>ІД: ${m.id.slice(-6).toUpperCase()}</span>
                        <span>${dateStr}, ${timeStr}</span>
                    </div>
                    
                    <div style="display: flex; align-items: center; justify-content: space-between; margin: 1.5rem 0;">
                        <div style="flex: 1; text-align: right; font-weight: 600; font-size: 1.1rem;">${m.home_team_name}</div>
                        <div style="font-size: 1.8rem; font-weight: 800; color: var(--accent); padding: 0 1.5rem; text-align: center;">${m.score.home}:${m.score.away}</div>
                        <div style="flex: 1; text-align: left; font-weight: 600; font-size: 1.1rem;">${m.away_team_name}</div>
                    </div>
                    
                    ${eventsHtml}
                    
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-top: auto; padding-top: 1.5rem; border-top: 1px solid var(--border); flex-wrap: wrap; gap: 10px;">
                        <span style="font-size: 0.75rem; text-transform: uppercase; font-weight: 700; color: ${statusColor}; letter-spacing: 1px;">${statusText}</span>
                        <button class="btn-minimal" style="background: rgba(255,255,255,0.05); padding: 0.6rem 1rem; font-size: 0.8rem; display: flex; align-items: center; gap: 8px;" onclick="openMatchEventModal('${m.id}', '${m.home_team_name}', '${m.away_team_name}')">
                            ${ICONS.plus} Фіксація події
                        </button>
                    </div>
                </div>
            `;
        });
    } catch (e) { console.error(e); }
}

async function createNewMatch() {
    const homeId = document.getElementById('match-home-team').value;
    const awayId = document.getElementById('match-away-team').value;
    const matchDate = document.getElementById('match-date').value;

    if (!homeId || !awayId || !matchDate) return;
    if (homeId === awayId) return alert("Системне повідомлення: Клуб не може грати сам проти себе.");

    try {
        const res = await fetch('/api/matches/add', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ home_team_id: homeId, away_team_id: awayId, date: matchDate })
        });

        if (res.ok) {
            document.getElementById('match-date').value = '';
            loadMatches();
        }
    } catch (e) { console.error(e); }
}

async function openMatchEventModal(matchId, home, away) {
    currentMatchIdForEvent = matchId;

    const pRes = await fetch('/api/players');
    const players = await pRes.json();
    const matchPlayers = players.filter(p => p.team_name === home || p.team_name === away);

    const selectEl = document.getElementById('modal-player-id');
    selectEl.innerHTML = '<option value="" disabled selected>Оберіть виконавця...</option>';

    matchPlayers.forEach(p => {
        selectEl.add(new Option(`${p.full_name} (${p.team_name})`, p.id));
    });

    document.getElementById('event-modal-overlay').style.display = 'flex';
}

function closeMatchEventModal() {
    document.getElementById('event-modal-overlay').style.display = 'none';
    currentMatchIdForEvent = null;
    document.getElementById('modal-event-type').value = 'goal';
    document.getElementById('modal-player-id').innerHTML = '';
    document.getElementById('modal-minute').value = '';
}

async function submitMatchEvent() {
    const eventType = document.getElementById('modal-event-type').value;
    const playerId = document.getElementById('modal-player-id').value;
    const minute = parseInt(document.getElementById('modal-minute').value);

    if (!playerId || isNaN(minute) || minute < 1 || minute > 120) {
        return alert("Системне повідомлення: Оберіть гравця та введіть коректну хвилину.");
    }

    const payload = {
        match_id: currentMatchIdForEvent,
        player_id: playerId,
        event_type: eventType,
        minute: minute
    };

    try {
        const res = await fetch('/api/matches/event', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            closeMatchEventModal();
            loadMatches();
            loadPlayers(document.getElementById('position-filter').value);
            loadTopScorers();
        }
    } catch (e) { console.error(e); }
}

async function loadTopScorers() {
    try {
        const res = await fetch('/api/players/top-scorers');
        const scorers = await res.json();
        const container = document.getElementById('top-scorers-container');
        if (!container) return;

        container.innerHTML = '';
        scorers.forEach((s, i) => {
            container.innerHTML += `
                <div class="luxury-card performance-widget" style="display: flex; flex-direction: column; justify-content: space-between;">
                    <span class="label-muted">Рейтинг #${i+1}</span>
                    <div class="stat-large" style="font-size: 4rem; font-weight: 300; color: var(--text-primary); margin: 0.5rem 0;">${s.goals}</div>
                    <div>
                        <div style="font-weight: 600; font-size: 1.1rem;">${s.full_name}</div>
                        <div style="font-size: 0.8rem; color: var(--accent);">${s.position}</div>
                    </div>
                </div>
            `;
        });
    } catch (e) { console.error(e); }
}

async function quickPlayerUpdate(name, field, increment = 1) {
    try {
        await fetch('/api/players/manual-update', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ full_name: name, field: field, increment: increment })
        });
        loadPlayers(document.getElementById('position-filter').value);
        loadTopScorers();
    } catch (e) { console.error(e); }
}